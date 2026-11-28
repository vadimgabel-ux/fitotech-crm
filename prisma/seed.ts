import { PrismaClient, PlantCategory, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  // ---------- Company settings (Fitotech SARL) ----------
  await prisma.companySettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      name: 'Fitotech SARL',
      addressLine1: '24, rue Principale',
      postalCode: 'L-7465',
      city: 'NOMMERN',
      country: 'Luxembourg',
      vatNumber: 'LU35080657',
      iban: 'LT033250046126475296',
      bic: 'REVOLT21',
      email: 'i@fitotech.lu',
      website: 'fitotech.lu',
      invoicePrefix: 'FT-',
      invoiceNextSequence: 464, // last issued was FT-463
      defaultVatRate: '3.00',
      defaultPaymentDays: 30,
    },
  });

  // ---------- Initial admin user (Vadim) ----------
  // Password comes from INITIAL_ADMIN_PASSWORD env var, or "change-me" as fallback.
  const adminPass = await bcrypt.hash(process.env.INITIAL_ADMIN_PASSWORD || 'change-me', 10);
  await prisma.user.upsert({
    where: { email: 'i@fitotech.lu' },
    update: {},
    create: {
      email: 'i@fitotech.lu',
      name: 'Vadim',
      passwordHash: adminPass,
      role: Role.ADMIN,
    },
  });

  // ---------- Grow modules (M01..M27 + E01..E02), 6 shelves each ----------
  const mainCodes = Array.from({ length: 27 }, (_, i) => `M${String(i + 1).padStart(2, '0')}`);
  const expCodes = ['E01', 'E02'];

  for (const code of [...mainCodes, ...expCodes]) {
    const mod = await prisma.growModule.upsert({
      where: { code },
      update: {},
      create: { code, experimental: code.startsWith('E') },
    });
    for (let n = 1; n <= 6; n++) {
      await prisma.shelf.upsert({
        where: { moduleId_number: { moduleId: mod.id, number: n } },
        update: {},
        create: { moduleId: mod.id, number: n },
      });
    }
  }

  // ---------- Plant types (varieties) ----------
  const plantTypes: { name: string; category: PlantCategory }[] = [
    { name: 'Basilic', category: PlantCategory.HERB },
    { name: 'Coriandre', category: PlantCategory.HERB },
    { name: 'Thym', category: PlantCategory.HERB },
    { name: 'Aneth', category: PlantCategory.HERB },
    { name: 'Radis Red Rambo', category: PlantCategory.MICROGREEN },
    { name: 'Radis Daikon', category: PlantCategory.MICROGREEN },
    { name: 'Pois BlueTooth', category: PlantCategory.MICROGREEN },
    { name: 'Pois', category: PlantCategory.MICROGREEN },
    { name: 'Cresson', category: PlantCategory.MICROGREEN },
    { name: 'Moutarde', category: PlantCategory.MICROGREEN },
    { name: 'Brocoli', category: PlantCategory.MICROGREEN },
    { name: 'Chou Rave', category: PlantCategory.MICROGREEN },
  ];

  const plantByName: Record<string, string> = {};
  for (const pt of plantTypes) {
    const row = await prisma.plantType.upsert({
      where: { name: pt.name },
      update: { category: pt.category },
      create: pt,
    });
    plantByName[pt.name] = row.id;
  }

  // ---------- Products (SKUs from existing invoices FT-462 / FT-463) ----------
  const products = [
    // Herbs
    { name: 'Basil 20gr', plant: 'Basilic', pkgG: 20, priceCents: 90 },
    { name: 'basilic barquette', plant: 'Basilic', pkgG: null, priceCents: 100 },

    // Microgreens — 20gr packs @ 1,80 €
    { name: 'Radis Red Rambo 20gr', plant: 'Radis Red Rambo', pkgG: 20, priceCents: 180 },
    { name: 'Pois BlueTooth 20gr', plant: 'Pois BlueTooth', pkgG: 20, priceCents: 180 },
    { name: 'Cresson 20gr', plant: 'Cresson', pkgG: 20, priceCents: 180 },
    { name: 'Moutarde 20gr', plant: 'Moutarde', pkgG: 20, priceCents: 180 },

    // Microgreens — barquettes @ 2,20 / 2,40 €
    { name: 'Micro Radis Daikon barquette', plant: 'Radis Daikon', pkgG: null, priceCents: 220 },
    { name: 'Micro Radis Red Rambo', plant: 'Radis Red Rambo', pkgG: null, priceCents: 220 },
    { name: 'Micro Pois', plant: 'Pois', pkgG: null, priceCents: 240 },
    { name: 'Micro Brocoli', plant: 'Brocoli', pkgG: null, priceCents: 220 },
    { name: 'Micro Chou Rave', plant: 'Chou Rave', pkgG: null, priceCents: 220 },
  ];

  for (const p of products) {
    await prisma.product.upsert({
      where: { name: p.name },
      update: {
        defaultPriceCents: p.priceCents,
        plantTypeId: plantByName[p.plant],
        packageWeightGrams: p.pkgG,
      },
      create: {
        name: p.name,
        plantTypeId: plantByName[p.plant],
        packageWeightGrams: p.pkgG,
        unit: 'pcs',
        defaultPriceCents: p.priceCents,
        defaultVatRate: '3.00',
      },
    });
  }

  // ---------- Clients ----------
  await prisma.client.upsert({
    where: { id: 'seed-grosbusch' },
    update: {},
    create: {
      id: 'seed-grosbusch',
      name: 'GROSBUSCH S.A.',
      vatNumber: 'LU31380782',
      street: '10-11, Z.A.E Le Triangle Vert',
      city: 'Ellange',
      postalCode: 'L-5691',
      country: 'Luxembourg',
    },
  });

  await prisma.client.upsert({
    where: { id: 'seed-resuma' },
    update: {},
    create: {
      id: 'seed-resuma',
      name: 'RESUMA S.A.',
      vatNumber: 'LU12774833',
      street: 'Route des 3 Cantons',
      city: 'WINDHOF',
      postalCode: 'L-8399',
      country: 'Luxembourg',
    },
  });

  console.log('Seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
