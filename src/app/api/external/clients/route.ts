// GET /api/external/clients
// Returns active clients for FitoTech UI (client mapping picker).

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireExternalToken } from '@/lib/external-auth';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  const fail = requireExternalToken(req);
  if (fail) return fail;
  const clients = await prisma.client.findMany({
    where: { active: true },
    select: { id: true, name: true, email: true, city: true },
    orderBy: { name: 'asc' },
  });
  return NextResponse.json({ clients });
}
