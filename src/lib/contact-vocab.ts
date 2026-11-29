import { prisma } from '@/lib/prisma';

/** The role and source keys actually in use, so the form can offer them. */
export async function usedVocab() {
  const [r, s] = await Promise.all([
    prisma.contact.groupBy({ by: ['role'] }),
    prisma.contact.groupBy({ by: ['source'] }),
  ]);
  return {
    roles: r.map((x) => x.role).filter((v): v is string => !!v),
    sources: s.map((x) => x.source).filter((v): v is string => !!v),
  };
}
