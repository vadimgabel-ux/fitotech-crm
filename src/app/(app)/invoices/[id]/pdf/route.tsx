import { pdf } from '@react-pdf/renderer';
import { prisma } from '@/lib/prisma';
import { loadCompanySettings } from '@/lib/invoice';
import { InvoicePdf } from '@/components/InvoicePdf';
import { auth } from '@/auth';
import { loadInvoiceLogo } from '@/lib/logo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function streamToBuffer(stream: NodeJS.ReadableStream): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    if (Buffer.isBuffer(chunk)) {
      chunks.push(chunk);
    } else if (typeof chunk === 'string') {
      chunks.push(Buffer.from(chunk));
    } else {
      chunks.push(Buffer.from(chunk as unknown as ArrayBuffer));
    }
  }
  return Buffer.concat(chunks);
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user) return new Response('Unauthorized', { status: 401 });

  const { id } = await params;

  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: {
      client: true,
      items: { orderBy: { position: 'asc' } },
    },
  });
  if (!invoice) return new Response('Not found', { status: 404 });

  const company = await loadCompanySettings();
  const logo = loadInvoiceLogo() ?? undefined;

  const stream = (await pdf(
    <InvoicePdf
      logo={logo}
      invoice={{
        number: invoice.number,
        issuedAt: invoice.issuedAt,
        dueAt: invoice.dueAt,
        notes: invoice.notes,
        subtotalCents: invoice.subtotalCents,
        vatCents: invoice.vatCents,
        totalCents: invoice.totalCents,
        client: invoice.client,
        items: invoice.items.map((it) => ({
          description: it.description,
          quantity: it.quantity,
          unit: it.unit,
          unitPriceCents: it.unitPriceCents,
          vatRate: it.vatRate.toString(),
          subtotalCents: it.subtotalCents,
        })),
      }}
      company={company}
    />,
  ).toBuffer()) as unknown as NodeJS.ReadableStream;

  const buffer = await streamToBuffer(stream);

  const url = new URL(request.url);
  const download = url.searchParams.get('download') === '1';

  return new Response(new Uint8Array(buffer), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${invoice.number}.pdf"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
