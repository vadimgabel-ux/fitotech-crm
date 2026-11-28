import path from 'node:path';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { contentTypeFor, serveStoredFile } from '@/lib/uploads';

// GET /contacts/<id>/photo            — the photographed business card, in place
// GET /contacts/<id>/photo?download=1 — the same, saved under a readable name
//
// `Contact.photo` holds the bare file name on disk and nothing else — no
// original filename, no mime type, because the hub never recorded them on the
// contact (a scan keeps those on the TaskAttachment it writes beside it). So
// the type comes from the stored name's extension, and the download name is
// built here rather than read out of the database.
//
// Signed in only. The middleware already guards /contacts, and this checks
// again: a file route is the one place where a missing session means handing
// bytes to a stranger rather than showing an empty page.

export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) {
    return new Response('Sign in to open this photo.\n', {
      status: 401,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  }

  const { id } = await params;
  const contact = await prisma.contact.findUnique({
    where: { id },
    select: { name: true, photo: true },
  });

  if (!contact) {
    return new Response('There is no contact with that address.\n', {
      status: 404,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  }

  if (!contact.photo) {
    return new Response(
      'No photo was ever taken of this contact — the details were typed in or filled in on a form.\n',
      { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } },
    );
  }

  // The name a save produces: "Business card — Robin Sheedy.jpg", keeping the
  // stored file's own extension so the type and the name cannot disagree.
  const safeName = contact.name.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'contact';
  const filename = `Business card — ${safeName}${path.extname(contact.photo)}`;

  const download = new URL(req.url).searchParams.has('download');
  return serveStoredFile(
    { stored: contact.photo, filename, mime: contentTypeFor(null, contact.photo) },
    { download },
  );
}
