import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { serveStoredFile } from '@/lib/uploads';

// GET /documents/<id>/file          — open it (a PDF or image renders in place)
// GET /documents/<id>/file?download=1 — save it under its original name
//
// Signed in only. The middleware already guards /documents, and this checks
// again: a file route is the one place where a missing session means handing
// bytes to a stranger rather than showing an empty page.

export const dynamic = 'force-dynamic';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user) {
    return new Response('Sign in to open this file.\n', {
      status: 401,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  }

  const { id } = await params;
  const doc = await prisma.document.findUnique({
    where: { id },
    select: { stored: true, filename: true, mime: true, kind: true, url: true },
  });

  if (!doc) {
    return new Response('There is no document with that address.\n', {
      status: 404,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  }

  // A link row has no bytes of its own. The screens link straight out to the
  // address, so this is only reached by a hand-typed URL — and bouncing a
  // request on to whatever is in the database would make this route an open
  // redirect, which it has no reason to be.
  if (doc.kind === 'link') {
    return new Response(
      `This document is a link, not a file${doc.url ? `: ${doc.url}` : ''}\n`,
      { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } },
    );
  }

  const download = new URL(req.url).searchParams.has('download');
  return serveStoredFile(doc, { download });
}
