// GET /admin/nameplates/preview.pdf?serial=…&… → nameplate PDF
//
// Stateless. Renders directly from query params so the operator can iterate
// on the form (edit fields, hit "Preview" → new tab) without persisting
// draft state. Two QR codes are generated on the fly (qrcode → base64 PNG
// → embedded as @react-pdf Image src).
//
// Auth: standard admin session (requireAdmin). No signed-URL path — this is
// only launched from the CRM admin UI, not from a headless helper app.

import { renderToBuffer } from '@react-pdf/renderer';
import QRCode from 'qrcode';
import { requireAdmin } from '@/lib/session';
import { Nameplate, type NameplateInput } from '../nameplate-doc';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function qrDataUrl(text: string): Promise<string> {
  // Version-adaptive, high error correction (M) — labels get scuffed in the
  // field, keeping this above L reduces scan failures. 512px keeps the PDF
  // rasterizer output crisp at 14mm × 14mm.
  return QRCode.toDataURL(text, { errorCorrectionLevel: 'M', margin: 1, width: 512 });
}

export async function GET(req: Request) {
  await requireAdmin();
  const url = new URL(req.url);
  const q = url.searchParams;
  const getReq = (k: string): string => {
    const v = (q.get(k) || '').trim();
    if (!v) throw new Error(`missing param: ${k}`);
    return v;
  };

  const serial = getReq('serial');
  const tgUrl  = getReq('tgUrl');
  const webUrl = getReq('webUrl');
  const login  = getReq('login');
  const pass   = getReq('pass');

  const [telegramQrPng, webAppQrPng] = await Promise.all([
    qrDataUrl(tgUrl),
    qrDataUrl(webUrl),
  ]);

  const input: NameplateInput = {
    serial,
    model:               (q.get('model') || 'M60').trim(),
    yearOfManufacture:   Number.parseInt(q.get('year') || String(new Date().getFullYear()), 10),
    voltage:             (q.get('voltage') || '220-240V ~ 50Hz').trim(),
    powerW:              Number.parseInt(q.get('powerW') || '30', 10),
    ipRating:            (q.get('ip') || 'IP44').trim(),
    manufacturer:        (q.get('mfr') || 'FITOTECH S.à r.l.').trim(),
    addressLine1:        (q.get('addr1') || '24, rue Principale').trim(),
    addressLine2:        (q.get('addr2') || 'L-7465 Nommern, Luxembourg').trim(),
    countryOfOrigin:     (q.get('origin') || 'LU').trim(),
    telegramQrPng,
    webAppQrPng,
    login,
    initialPassword:     pass,
  };

  const buf = await renderToBuffer(Nameplate(input));

  return new Response(buf as unknown as BodyInit, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${serial}-nameplate.pdf"`,
    },
  });
}
