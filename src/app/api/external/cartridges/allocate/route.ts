// POST /api/external/cartridges/allocate
// Body: { crmClientId, items: [{ crop, qty }], reference? }
//
// Вызывается из FitoTech в момент, когда админ ПОДТВЕРЖДАЕТ заявку шефа на
// картриджи. Закрепляет за клиентом нужное количество картриджей из склада:
// STOCK → SOLD, проставляет soldToClientId и soldAt. С этого момента они
// попадают в stockAtClient в /clients/:id/balance — то есть «на полке у
// клиента», и вычтутся оттуда сами, когда камера увидит их на установке
// (usage → IN_USE).
//
// СЧЁТ ЗДЕСЬ НЕ СОЗДАЁТСЯ, и это осознанно. Нумерация, НДС и снимок цены
// живут в server actions интерфейса CRM; дублировать эту логику во внешней
// ручке значит рано или поздно разъехаться нумерацией — а счёт документ
// юридический. Ручка возвращает всё, что нужно для выставления счёта в один
// клик (плант-тайпы, количества, id закреплённых картриджей), но сам счёт
// выставляет человек в CRM.
//
// Идемпотентности по повторному вызову НЕТ намеренно: повторное
// подтверждение той же заявки закрепило бы вторую партию. На стороне
// FitoTech статус заявки меняется на confirmed до вызова, поэтому второго
// раза не случается; если нужно — передавайте reference и проверяйте его.

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireExternalToken } from '@/lib/external-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Item = { crop?: string; qty?: number };

export async function POST(req: Request) {
  const fail = requireExternalToken(req);
  if (fail) return fail;

  let body: { crmClientId?: string; items?: Item[]; reference?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }

  const crmClientId = String(body.crmClientId || '');
  const items = Array.isArray(body.items) ? body.items : [];
  if (!crmClientId || !items.length) {
    return NextResponse.json({ error: 'crmClientId and items required' }, { status: 400 });
  }

  const client = await prisma.client.findUnique({
    where: { id: crmClientId },
    select: { id: true, name: true },
  });
  if (!client) return NextResponse.json({ error: 'Client not found' }, { status: 404 });

  const now = new Date();
  const allocated: Array<{
    crop: string; plantTypeId: string; requested: number; allocated: number;
    cartridgeIds: string[]; shortfall: number;
  }> = [];

  for (const raw of items) {
    const crop = String(raw.crop || '').trim();
    const qty = Number(raw.qty);
    if (!crop || !Number.isInteger(qty) || qty <= 0 || qty > 500) continue;

    // Названия культуры приезжают из FitoTech и могут быть на французском
    // (из CRM через ArUco) или на английском (из ручного пикера). Ищем без
    // учёта регистра; если не нашли — не выдумываем, а честно сообщаем.
    const plantType = await prisma.plantType.findFirst({
      where: { name: { equals: crop, mode: 'insensitive' } },
      select: { id: true, name: true },
    });
    if (!plantType) {
      allocated.push({ crop, plantTypeId: '', requested: qty, allocated: 0, cartridgeIds: [], shortfall: qty });
      continue;
    }

    // Берём самые «старые» по сроку годности — у картриджей есть expiresAt
    // (60 дней от производства), и отгружать надо то, что протухнет раньше.
    // Просроченные и уже проданные не трогаем.
    const free = await prisma.cartridge.findMany({
      where: { plantTypeId: plantType.id, status: 'STOCK', expiresAt: { gt: now } },
      orderBy: { expiresAt: 'asc' },
      take: qty,
      select: { id: true },
    });

    if (free.length) {
      await prisma.cartridge.updateMany({
        where: { id: { in: free.map((c) => c.id) } },
        data: { status: 'SOLD', soldToClientId: client.id, soldAt: now },
      });
    }

    allocated.push({
      crop: plantType.name,
      plantTypeId: plantType.id,
      requested: qty,
      allocated: free.length,
      cartridgeIds: free.map((c) => c.id),
      // Не хватило на складе — значит партию надо произвести. Молчать об этом
      // нельзя: иначе клиенту подтвердят заказ, которого физически нет.
      shortfall: qty - free.length,
    });
  }

  const totalAllocated = allocated.reduce((s, a) => s + a.allocated, 0);
  const totalShortfall = allocated.reduce((s, a) => s + a.shortfall, 0);

  console.log(
    `[ALLOCATE] client=${client.name} закреплено=${totalAllocated} нехватка=${totalShortfall}` +
    (body.reference ? ` ref=${body.reference}` : '')
  );

  return NextResponse.json({
    ok: true,
    client,
    allocated,
    totalAllocated,
    totalShortfall,
    // Подсказка вызывающей стороне: счёт человек выставляет руками в CRM.
    invoiceUrl: `/invoices/new?clientId=${client.id}`,
  });
}
