import { pdf } from '@react-pdf/renderer';
import { InvoiceStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { loadCompanySettings } from '@/lib/invoice';
import { InvoicePdf } from '@/components/InvoicePdf';
import { sendMail } from '@/lib/email';
import { loadInvoiceLogo } from '@/lib/logo';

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

export async function sendInvoiceByEmail(invoiceId: string): Promise<void> {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      client: true,
      items: { orderBy: { position: 'asc' } },
    },
  });
  if (!invoice) throw new Error('Invoice not found');
  if (!invoice.client.email) {
    throw new Error(`${invoice.client.name} has no email on file — add one in Clients first.`);
  }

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

  const pdfBuffer = await streamToBuffer(stream);

  const text = [
    `Dear ${invoice.client.name},`,
    '',
    `Please find attached invoice ${invoice.number}.`,
    '',
    'Best regards,',
    company.name,
  ].join('\n');

  const html = `
    <div style="font-family: Inter, Arial, sans-serif; font-size: 14px; color: #111; line-height: 1.6;">
      <p>Dear ${invoice.client.name},</p>
      <p>Please find attached invoice <strong>${invoice.number}</strong>.</p>
      <p style="margin-top: 24px;">Best regards,<br/><strong>${company.name}</strong></p>
    </div>
  `;

  await sendMail({
    to: invoice.client.email,
    subject: `Invoice ${invoice.number} from ${company.name}`,
    text,
    html,
    attachments: [
      {
        filename: `${invoice.number}.pdf`,
        content: pdfBuffer,
        contentType: 'application/pdf',
      },
    ],
  });

  const patch: { sentAt: Date; status?: InvoiceStatus } = { sentAt: new Date() };
  if (invoice.status === InvoiceStatus.DRAFT) patch.status = InvoiceStatus.SENT;
  await prisma.invoice.update({ where: { id: invoiceId }, data: patch });
}
