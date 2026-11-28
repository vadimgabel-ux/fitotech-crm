// Import harvest records from a Notion-style text extract (pdftotext -layout).
// Each data row has shelf/module/plant/weight. Date and time are on separate lines.
// Idempotent on (moduleId, shelfId, plantTypeId, harvestedAt, weightGrams) — duplicates skipped.
//
// Run:
//   docker compose exec -T crm node_modules/.bin/tsx prisma/import-harvest.ts /tmp/harvest.txt

import { readFileSync } from 'node:fs';
import { PrismaClient, Role } from '@prisma/client';

const prisma = new PrismaClient();

const MONTHS: Record<string, number> = {
  January: 0, February: 1, March: 2, April: 3, May: 4, June: 5,
  July: 6, August: 7, September: 8, October: 9, November: 10, December: 11,
};

const PLANT_MAP: Record<string, string> = {
  Basil: 'Basilic',
  Thyme: 'Thym',
  Coriander: 'Coriandre',
  Dill: 'Aneth',
};

type Row = {
  shelf: number;
  moduleNum: number; // 1..27 etc
  plantRaw: string;
  weightKg: number;
  date: { year: number; month: number; day: number } | null;
  time: { hour: number; minute: number; pm: boolean } | null;
};

function parse(raw: string): Row[] {
  const lines = raw.split('\n');
  const rows: Row[] = [];
  let currentDate: Row['date'] = null;
  let partialDate: { month: number; day: number } | null = null;

  // Two source formats:
  //   Line 2: full date on one line, time alone after data row
  //     "April 15, 2026" / data / "5:09 PM"
  //   Line 1: date wrapped across lines, year+time together after data row
  //     "December 8," / data / "2025 2:34 PM"
  const fullDateRe = /^\s*([A-Z][a-z]+)\s+(\d{1,2}),\s+(\d{4})\s*$/;
  const partialDateRe = /^\s*([A-Z][a-z]+)\s+(\d{1,2}),\s*$/;
  const yearTimeRe = /^\s*(\d{4})\s+(\d{1,2}):(\d{2})\s*(AM|PM)\s*$/;
  const timeRe = /^\s*(\d{1,2}):(\d{2})\s*(AM|PM)\s*$/;
  const dataRe = /^\s*(\d)\s+(\d{1,2})\s+([A-Za-z]+)\s+([\d.]+)\s*$/;

  for (const line of lines) {
    let m;
    if ((m = line.match(fullDateRe))) {
      const month = MONTHS[m[1]];
      if (month === undefined) continue;
      currentDate = { year: parseInt(m[3]), month, day: parseInt(m[2]) };
      partialDate = null;
    } else if ((m = line.match(partialDateRe))) {
      const month = MONTHS[m[1]];
      if (month === undefined) continue;
      partialDate = { month, day: parseInt(m[2]) };
    } else if ((m = line.match(yearTimeRe))) {
      const year = parseInt(m[1]);
      if (partialDate) {
        currentDate = { ...partialDate, year };
        partialDate = null;
      }
      const last = rows[rows.length - 1];
      if (last && !last.time) {
        last.time = { hour: parseInt(m[2]), minute: parseInt(m[3]), pm: m[4] === 'PM' };
        if (!last.date && currentDate) last.date = currentDate;
      }
    } else if ((m = line.match(dataRe))) {
      rows.push({
        shelf: parseInt(m[1]),
        moduleNum: parseInt(m[2]),
        plantRaw: m[3],
        weightKg: parseFloat(m[4]),
        date: currentDate,
        time: null,
      });
    } else if ((m = line.match(timeRe))) {
      const last = rows[rows.length - 1];
      if (last && !last.time) {
        last.time = { hour: parseInt(m[1]), minute: parseInt(m[2]), pm: m[3] === 'PM' };
      }
    }
  }

  return rows;
}

function toDate(row: Row): Date {
  if (!row.date) throw new Error('Row without date');
  const { year, month, day } = row.date;
  let hour = 12;
  let minute = 0;
  if (row.time) {
    hour = row.time.hour % 12;
    if (row.time.pm) hour += 12;
    minute = row.time.minute;
  }
  return new Date(Date.UTC(year, month, day, hour, minute));
}

async function main() {
  const file = process.argv[2];
  if (!file) {
    console.error('Usage: import-harvest.ts <path-to-text>');
    process.exit(1);
  }

  const raw = readFileSync(file, 'utf8');
  const rows = parse(raw);
  console.log(`Parsed ${rows.length} harvest rows`);

  const admin = await prisma.user.findFirst({
    where: { role: Role.ADMIN },
    orderBy: { createdAt: 'asc' },
  });
  if (!admin) throw new Error('No admin user found');

  // Module map: "01" → M01
  const modules = await prisma.growModule.findMany({
    select: { id: true, code: true },
  });
  const moduleByCode: Record<string, string> = Object.fromEntries(
    modules.map((m) => [m.code, m.id]),
  );

  const shelves = await prisma.shelf.findMany({
    select: { id: true, moduleId: true, number: true },
  });
  const shelfKey = (modId: string, num: number) => `${modId}#${num}`;
  const shelfByKey: Record<string, string> = Object.fromEntries(
    shelves.map((s) => [shelfKey(s.moduleId, s.number), s.id]),
  );

  const plants = await prisma.plantType.findMany({ select: { id: true, name: true } });
  const plantByName: Record<string, string> = Object.fromEntries(
    plants.map((p) => [p.name, p.id]),
  );

  let created = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const row of rows) {
    const code = `M${String(row.moduleNum).padStart(2, '0')}`;
    const moduleId = moduleByCode[code];
    if (!moduleId) {
      errors.push(`Unknown module: ${code}`);
      continue;
    }
    const shelfId = shelfByKey[shelfKey(moduleId, row.shelf)];
    if (!shelfId) {
      errors.push(`Unknown shelf: ${code} / shelf ${row.shelf}`);
      continue;
    }
    const plantName = PLANT_MAP[row.plantRaw] ?? row.plantRaw;
    const plantTypeId = plantByName[plantName];
    if (!plantTypeId) {
      errors.push(`Unknown plant: ${row.plantRaw} → ${plantName}`);
      continue;
    }
    if (!row.date) {
      errors.push('Row without date');
      continue;
    }

    const harvestedAt = toDate(row);
    const weightGrams = Math.round(row.weightKg * 1000);

    // Skip duplicate: same module/shelf/plant/time/weight
    const dup = await prisma.harvestRecord.findFirst({
      where: { moduleId, shelfId, plantTypeId, harvestedAt, weightGrams },
      select: { id: true },
    });
    if (dup) {
      skipped++;
      continue;
    }

    await prisma.harvestRecord.create({
      data: {
        moduleId,
        shelfId,
        plantTypeId,
        weightGrams,
        harvestedAt,
        userId: admin.id,
      },
    });
    created++;
  }

  console.log(`Created ${created}, skipped (duplicates) ${skipped}`);
  if (errors.length) {
    console.log(`${errors.length} error(s):`);
    const counts = new Map<string, number>();
    for (const e of errors) counts.set(e, (counts.get(e) ?? 0) + 1);
    for (const [msg, n] of counts) console.log(`  ${n}× ${msg}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
