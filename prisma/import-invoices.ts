// Import historical invoices from a layout-preserved text extract (pdftotext -layout).
// Idempotent: upserts by invoice number.
//
// Run on the server:
//   docker compose exec -T crm node_modules/.bin/tsx prisma/import-invoices.ts /tmp/invoices.txt

import { readFileSync } from 'node:fs';
import { InvoiceStatus, PlantCategory, Prisma, PrismaClient, Role } from '@prisma/client';

const prisma = new PrismaClient();

const MONTHS: Record<string, number> = {
  Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
  Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
};

function parseDate(s: string): Date {
  const m = s.trim().match(/^(\d{1,2})\s+(\w{3})\s+(\d{4})$/);
  if (!m) throw new Error('Bad date: ' + s);
  const day = parseInt(m[1], 10);
  const month = MONTHS[m[2]];
  const year = parseInt(m[3], 10);
  return new Date(Date.UTC(year, month, day));
}

function moneyToCents(s: string): number {
  // "420,00" or "1.234,56" → cents
  const clean = s.trim().replace(/\s/g, '').replace(/\./g, '').replace(',', '.');
  const n = Number(clean);
  if (!Number.isFinite(n)) throw new Error('Bad money: ' + s);
  return Math.round(n * 100);
}

function intFromDecimal(s: string): number {
  // "420,00" → 420
  const n = Number(s.trim().replace(/\./g, '').replace(',', '.'));
  return Math.round(n);
}

type ParsedItem = {
  position: number;
  description: string;
  quantity: number;
  unitPriceCents: number;
  amountCents: number;
};

type ParsedInvoice = {
  number: string;
  sequence: number;
  clientName: string;
  issuedAt: Date;
  dueAt: Date;
  items: ParsedItem[];
  subtotalCents: number;
  vatCents: number;
  totalCents: number;
};

function parseInvoices(raw: string): ParsedInvoice[] {
  const chunks = raw.split(/(?=Invoice#\s+FT-\d+)/);
  const out: ParsedInvoice[] = [];

  for (const chunk of chunks) {
    const numMatch = chunk.match(/Invoice#\s+(FT-(\d+))/);
    if (!numMatch) continue;
    const number = numMatch[1];
    const sequence = parseInt(numMatch[2], 10);

    const billMatch = chunk.match(/Bill To\s*\n\s*(\S.*?)\s*\n/);
    if (!billMatch) throw new Error(`${number}: no Bill To`);
    const clientName = billMatch[1].trim();

    const issueMatch = chunk.match(/Invoice Date\s*:\s*(\d{1,2}\s+\w{3}\s+\d{4})/);
    const dueMatch = chunk.match(/Due Date\s*:\s*(\d{1,2}\s+\w{3}\s+\d{4})/);
    if (!issueMatch || !dueMatch) throw new Error(`${number}: dates missing`);
    const issuedAt = parseDate(issueMatch[1]);
    const dueAt = parseDate(dueMatch[1]);

    // Items block
    const itemStart = chunk.indexOf('Item & Description');
    const itemEnd = chunk.indexOf('Sub Total');
    if (itemStart < 0 || itemEnd < 0) throw new Error(`${number}: items block missing`);
    const lines = chunk.slice(itemStart, itemEnd).split('\n');

    const items: ParsedItem[] = [];
    for (const raw of lines) {
      const line = raw.trimEnd();
      const m = line.match(/^\s*(\d+)\s+(.+?)\s{2,}([\d.,]+)\s+([\d.,]+)\s+([\d.,]+)\s*$/);
      if (!m) continue;
      items.push({
        position: parseInt(m[1], 10),
        description: m[2].trim(),
        quantity: intFromDecimal(m[3]),
        unitPriceCents: moneyToCents(m[4]),
        amountCents: moneyToCents(m[5]),
      });
    }

    if (items.length === 0) throw new Error(`${number}: no items parsed`);

    const subMatch = chunk.match(/Sub Total\s+([\d.,]+)/);
    const vatMatch = chunk.match(/VAT\s*\(\s*3\s*%\s*\)\s+([\d.,]+)/);
    const totalMatch = chunk.match(/Total\s+€([\d.,]+)/);
    if (!subMatch || !vatMatch || !totalMatch) {
      throw new Error(`${number}: totals missing`);
    }

    out.push({
      number,
      sequence,
      clientName,
      issuedAt,
      dueAt,
      items,
      subtotalCents: moneyToCents(subMatch[1]),
      vatCents: moneyToCents(vatMatch[1]),
      totalCents: moneyToCents(totalMatch[1]),
    });
  }

  return out;
}

// Heuristic mapping from product description to plant type.
function guessPlant(desc: string): { plant: string | null; category: PlantCategory } {
  const d = desc.toLowerCase();
  if (d.includes('basil') || d.includes('basilic')) return { plant: 'Basilic', category: PlantCategory.HERB };
  if (d.includes('coriand')) return { plant: 'Coriandre', category: PlantCategory.HERB };
  if (d.includes('thym')) return { plant: 'Thym', category: PlantCategory.HERB };
  if (d.includes('aneth') || d.includes('dill')) return { plant: 'Aneth', category: PlantCategory.HERB };
  if (d.includes('red rambo')) return { plant: 'Radis Red Rambo', category: PlantCategory.MICROGREEN };
  if (d.includes('daikon')) return { plant: 'Radis Daikon', category: PlantCategory.MICROGREEN };
  if (d.includes('bluetooth')) return { plant: 'Pois BlueTooth', category: PlantCategory.MICROGREEN };
  if (d.includes('pois')) return { plant: 'Pois', category: PlantCategory.MICROGREEN };
  if (d.includes('cresson')) return { plant: 'Cresson', category: PlantCategory.MICROGREEN };
  if (d.includes('moutarde')) return { plant: 'Moutarde', category: PlantCategory.MICROGREEN };
  if (d.includes('brocoli') || d.includes('broccoli')) return { plant: 'Brocoli', category: PlantCategory.MICROGREEN };
  if (d.includes('chou')) return { plant: 'Chou Rave', category: PlantCategory.MICROGREEN };
  if (d.includes('tournesol') || d.includes('sunflower')) return { plant: 'Tournesol', category: PlantCategory.MICROGREEN };
  return { plant: null, category: PlantCategory.OTHER };
}

function packageWeight(desc: string): number | null {
  const m = desc.match(/(\d+)\s*gr\b/i);
  return m ? parseInt(m[1], 10) : null;
}

async function main() {
  const file = process.argv[2];
  if (!file) {
    console.error('Usage: import-invoices.ts <path-to-text-extract>');
    process.exit(1);
  }

  const raw = readFileSync(file, 'utf8');
  const invoices = parseInvoices(raw);
  console.log(`Parsed ${invoices.length} invoices`);

  // Ensure an admin user exists for createdById
  const admin = await prisma.user.findFirst({
    where: { role: Role.ADMIN },
    orderBy: { createdAt: 'asc' },
  });
  if (!admin) throw new Error('No admin user found — run the seed first.');

  // Ensure clients exist (by name)
  const uniqueClients = new Set(invoices.map((i) => i.clientName));
  for (const name of uniqueClients) {
    const existing = await prisma.client.findFirst({ where: { name } });
    if (!existing) {
      await prisma.client.create({
        data: { name, country: 'Luxembourg' },
      });
      console.log(`Created client: ${name}`);
    }
  }
  const clientByName = Object.fromEntries(
    (await prisma.client.findMany()).map((c) => [c.name, c.id]),
  );

  // Ensure plant types and products exist (by product name)
  const uniqueProductNames = new Set<string>();
  const productDefaultPrice = new Map<string, number>();
  for (const inv of invoices) {
    for (const it of inv.items) {
      uniqueProductNames.add(it.description);
      if (!productDefaultPrice.has(it.description)) {
        productDefaultPrice.set(it.description, it.unitPriceCents);
      }
    }
  }

  // Plant types
  const plantByName = new Map<string, string>(
    (await prisma.plantType.findMany()).map((p) => [p.name, p.id]),
  );
  for (const name of uniqueProductNames) {
    const { plant, category } = guessPlant(name);
    if (plant && !plantByName.has(plant)) {
      const created = await prisma.plantType.create({ data: { name: plant, category } });
      plantByName.set(plant, created.id);
      console.log(`Created plant type: ${plant}`);
    }
  }

  // Products
  const productByName = new Map<string, { id: string; price: number }>(
    (await prisma.product.findMany()).map((p) => [p.name, { id: p.id, price: p.defaultPriceCents }]),
  );
  for (const name of uniqueProductNames) {
    if (productByName.has(name)) continue;
    const { plant } = guessPlant(name);
    const plantId = plant ? plantByName.get(plant) : null;
    const price = productDefaultPrice.get(name) ?? 0;
    const weight = packageWeight(name);
    const created = await prisma.product.create({
      data: {
        name,
        plantTypeId: plantId ?? null,
        packageWeightGrams: weight,
        unit: 'pcs',
        defaultPriceCents: price,
        defaultVatRate: new Prisma.Decimal('3.00'),
      },
    });
    productByName.set(name, { id: created.id, price });
    console.log(`Created product: ${name} @ ${(price / 100).toFixed(2)} €`);
  }

  // Import invoices
  let created = 0;
  let skipped = 0;
  for (const inv of invoices) {
    const existing = await prisma.invoice.findUnique({ where: { number: inv.number } });
    if (existing) {
      skipped++;
      continue;
    }

    await prisma.invoice.create({
      data: {
        number: inv.number,
        sequence: inv.sequence,
        clientId: clientByName[inv.clientName],
        issuedAt: inv.issuedAt,
        dueAt: inv.dueAt,
        status: InvoiceStatus.PAID,
        sentAt: inv.issuedAt,
        paidAt: inv.dueAt,
        subtotalCents: inv.subtotalCents,
        vatCents: inv.vatCents,
        totalCents: inv.totalCents,
        createdById: admin.id,
        items: {
          create: inv.items.map((it) => {
            const vatCents = Math.round((it.amountCents * 3) / 100);
            return {
              productId: productByName.get(it.description)?.id ?? null,
              description: it.description,
              quantity: it.quantity,
              unit: 'pcs',
              unitPriceCents: it.unitPriceCents,
              vatRate: new Prisma.Decimal('3.00'),
              subtotalCents: it.amountCents,
              vatCents,
              totalCents: it.amountCents + vatCents,
              position: it.position,
            };
          }),
        },
      },
    });
    created++;
  }
  console.log(`Invoices: created ${created}, skipped ${skipped}`);

  // Bump next sequence past the highest imported number
  const maxSeq = Math.max(...invoices.map((i) => i.sequence));
  await prisma.companySettings.update({
    where: { id: 1 },
    data: { invoiceNextSequence: maxSeq + 1 },
  });
  console.log(`Next invoice sequence set to ${maxSeq + 1}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
