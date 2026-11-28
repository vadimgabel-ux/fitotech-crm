// Remap harvest records: M01→M21, M02→M22, ..., M06→M26 (Line 2 correction).
// Only touches records currently on M01..M06. Safe to re-run.

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const OFFSET = 20;
const FROM_RANGE = [1, 2, 3, 4, 5, 6];

async function main() {
  const sourceCodes = FROM_RANGE.map((n) => `M${String(n).padStart(2, '0')}`);
  const targetCodes = FROM_RANGE.map((n) => `M${String(n + OFFSET).padStart(2, '0')}`);

  const modules = await prisma.growModule.findMany({
    where: { code: { in: [...sourceCodes, ...targetCodes] } },
    select: { id: true, code: true },
  });
  const byCode = Object.fromEntries(modules.map((m) => [m.code, m.id]));
  for (const c of [...sourceCodes, ...targetCodes]) {
    if (!byCode[c]) throw new Error(`Module ${c} not found`);
  }

  const shelves = await prisma.shelf.findMany({
    where: { moduleId: { in: Object.values(byCode) } },
    select: { id: true, moduleId: true, number: true },
  });
  const shelfOf = (moduleId: string, number: number) =>
    shelves.find((s) => s.moduleId === moduleId && s.number === number)?.id;

  let moved = 0;
  for (let i = 0; i < FROM_RANGE.length; i++) {
    const fromId = byCode[sourceCodes[i]];
    const toId = byCode[targetCodes[i]];

    const records = await prisma.harvestRecord.findMany({
      where: { moduleId: fromId },
      select: { id: true, shelfId: true },
    });

    for (const r of records) {
      const oldShelf = shelves.find((s) => s.id === r.shelfId);
      if (!oldShelf) continue;
      const newShelfId = shelfOf(toId, oldShelf.number);
      if (!newShelfId) throw new Error(`Target shelf missing: ${targetCodes[i]} / ${oldShelf.number}`);
      await prisma.harvestRecord.update({
        where: { id: r.id },
        data: { moduleId: toId, shelfId: newShelfId },
      });
      moved++;
    }
    console.log(`${sourceCodes[i]} → ${targetCodes[i]}: ${records.length} records`);
  }

  console.log(`Total moved: ${moved}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
