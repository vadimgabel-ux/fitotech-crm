import { prisma } from '@/lib/prisma';
import { auth } from '@/auth';
import { invoiceState, STATE_LABEL } from '@/lib/invoice-status';
import { luxDateInputValue } from '@/lib/date';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function csvField(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return '';
  const s = String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function GET() {
  const session = await auth();
  if (!session?.user) return new Response('Unauthorized', { status: 401 });

  const invoices = await prisma.invoice.findMany({
    orderBy: [{ sequence: 'desc' }],
    include: { client: { select: { name: true, vatNumber: true } } },
  });

  const rows: (string | number | null)[][] = [
    [
      'Number',
      'Status',
      'Issued',
      'Due',
      'Client',
      'Client VAT',
      'Subtotal EUR',
      'VAT EUR',
      'Total EUR',
      'Paid',
    ],
    ...invoices.map((i) => [
      i.number,
      // Same column, same position; the value is the derived one the screens
      // show (PAID / NOT PAID / OVERDUE / CANCELLED), upper-cased as before.
      STATE_LABEL[invoiceState(i)].toUpperCase(),
      luxDateInputValue(i.issuedAt),
      i.dueAt ? luxDateInputValue(i.dueAt) : '',
      i.client.name,
      i.client.vatNumber ?? '',
      (i.subtotalCents / 100).toFixed(2),
      (i.vatCents / 100).toFixed(2),
      (i.totalCents / 100).toFixed(2),
      i.paidAt ? luxDateInputValue(i.paidAt) : '',
    ]),
  ];

  const csv = '\uFEFF' + rows.map((r) => r.map(csvField).join(',')).join('\n');
  const today = luxDateInputValue();

  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="fitotech-invoices-${today}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
