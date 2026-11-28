// Bearer-token auth for inter-service API (FitoTech ↔ CRM).
// Token is the same string in both services' env (CRM_API_TOKEN). Generate
// once with `openssl rand -hex 32`, copy into both .env files.

import { NextResponse } from 'next/server';

export function requireExternalToken(req: Request): NextResponse | null {
  const expected = process.env.CRM_API_TOKEN;
  if (!expected) {
    console.error('[external-auth] CRM_API_TOKEN not set in env');
    return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 });
  }
  const header = req.headers.get('authorization') || '';
  const got = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!got || got !== expected) {
    return NextResponse.json({ error: 'Invalid or missing bearer token' }, { status: 401 });
  }
  return null; // OK
}

// ISO week-based batch code: B-2026-W19-001 (auto-incrementing within week)
export async function nextBatchCode(prisma: import('@prisma/client').PrismaClient): Promise<string> {
  const now = new Date();
  const year = now.getFullYear();
  // ISO week
  const target = new Date(Date.UTC(year, now.getMonth(), now.getDate()));
  target.setUTCDate(target.getUTCDate() + 4 - (target.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((target.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  const weekStr = String(week).padStart(2, '0');
  const prefix = `B-${year}-W${weekStr}`;
  const count = await prisma.cartridgeBatch.count({ where: { code: { startsWith: prefix } } });
  return `${prefix}-${String(count + 1).padStart(3, '0')}`;
}

// ArUco DICT_4X4_1000 has exactly 1000 unique markers (id 0..999).
// Each cartridge uses a PAIR of markers (left, right) → 1M unique combinations.
export const ARUCO_DICT_SIZE = 1000;
export const EXPIRY_DAYS = 60;

// Allocate `count` unique (L, R) pairs that aren't already used in the DB.
// Note: the schema's @@unique([arucoIdL, arucoIdR]) is enforced regardless of
// `status` — historic COMPLETED / EXPIRED / RECALLED rows still occupy their
// pair and would collide on `cartridge.createMany`. Earlier this function only
// excluded STOCK | SOLD | IN_USE, which led to a silent 500 on every produce
// once any cartridge had been completed (root cause of the broken admin page
// + external API on June 4, 2026).
//
// We still let pairs be "recycled" — that is the LONG-TERM intent — but it
// requires deleting the historic row (e.g. via a future GC step), not relying
// on uniqueness loopholes. For now: a pair is taken if it exists at all.
export async function allocateArucoPairs(
  prisma: import('@prisma/client').PrismaClient,
  count: number,
): Promise<{ arucoIdL: number; arucoIdR: number }[]> {
  if (count < 1 || count > 256) throw new Error('Count must be 1..256');

  const live = await prisma.cartridge.findMany({
    select: { arucoIdL: true, arucoIdR: true },
  });
  // Build a set of "used" pairs encoded as L*1000+R for O(1) lookup
  const taken = new Set<number>(live.map((c) => c.arucoIdL * ARUCO_DICT_SIZE + c.arucoIdR));

  // Skip ids 0 and 1 entirely — in DICT_4X4_1000 they are mostly-uniform
  // patterns (id=0 = all black) which the OpenCV detector loses under
  // perspective on M60-4's top-rail stickers (sticker sits on a slight curve
  // of the tray bortik, at the fisheye-edge of the camera). Empirically only
  // ONE of the two markers in (0, R) pairs was detected, and that one was
  // mis-read as a random ID due to the close Hamming distance of the dict.
  // Starting allocations from id=2 gives both markers stable internal
  // black/white structure that survives perspective distortion.
  const SKIP_IDS = new Set<number>([0, 1]);

  const pairs: { arucoIdL: number; arucoIdR: number }[] = [];
  for (let L = 0; L < ARUCO_DICT_SIZE && pairs.length < count; L++) {
    if (SKIP_IDS.has(L)) continue;
    for (let R = 0; R < ARUCO_DICT_SIZE && pairs.length < count; R++) {
      if (SKIP_IDS.has(R)) continue;
      if (L === R) continue;                            // skip mirror pairs — keeps PDF visually distinct
      if (taken.has(L * ARUCO_DICT_SIZE + R)) continue; // already in use
      pairs.push({ arucoIdL: L, arucoIdR: R });
    }
  }
  if (pairs.length < count) {
    throw new Error(`Out of ArUco pairs: ${pairs.length} free, ${count} requested.`);
  }
  return pairs;
}

// Формат кода картриджа для Code128-стикера: [PlantType.codePrefix]-[3digit].
// Пример: "RG-042" — Radis Green, серия 042. Уникальность глобальная (не
// только внутри культуры) — префикс дискриминирует, но БД-констрейнт
// проверяется по полной строке.
//
// Максимум 999 картриджей на культуру — потом надо расширять до 4 цифр.
// На нашем объёме (10 в месяц на пик) хватит на 8+ лет — переживёт систему.
export async function allocateCartridgeCodes(
  prisma: import('@prisma/client').PrismaClient,
  plantTypeId: string,
  count: number,
): Promise<string[]> {
  if (count < 1 || count > 256) throw new Error('Count must be 1..256');

  const pt = await prisma.plantType.findUnique({
    where: { id: plantTypeId },
    select: { codePrefix: true, name: true },
  });
  if (!pt) throw new Error(`PlantType ${plantTypeId} not found`);
  if (!pt.codePrefix) {
    throw new Error(
      `PlantType "${pt.name}" has no codePrefix — set it before producing Code128 stickers.`,
    );
  }
  const prefix = pt.codePrefix.toUpperCase();
  if (!/^[A-Z]{2}$/.test(prefix)) {
    throw new Error(`Invalid codePrefix "${prefix}" — must be 2 uppercase letters.`);
  }

  // Ищем максимальный serial среди уже существующих кодов с этим префиксом.
  // startsWith фильтрует по подстроке, потом парсим trailing число.
  const existing = await prisma.cartridge.findMany({
    where: { code: { startsWith: `${prefix}-` } },
    select: { code: true },
  });
  let maxSerial = 0;
  for (const { code } of existing) {
    const m = code?.match(/^[A-Z]{2}-(\d{3})$/);
    if (!m) continue;
    const n = parseInt(m[1], 10);
    if (n > maxSerial) maxSerial = n;
  }
  const codes: string[] = [];
  for (let i = 1; i <= count; i++) {
    const serial = maxSerial + i;
    if (serial > 999) {
      throw new Error(
        `Code space exhausted for "${prefix}" (>999). Rotate to a wider format before producing more.`,
      );
    }
    codes.push(`${prefix}-${String(serial).padStart(3, '0')}`);
  }
  return codes;
}
