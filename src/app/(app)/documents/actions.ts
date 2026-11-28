'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';

// The shared shelf: brochures, price analyses, links to things living
// elsewhere. There is no upload here yet — a "file" row is a reference to a
// file on the old hub's disk, and every screen that shows one says so. When
// storage exists on the server, this is where the upload joins.

const schema = z
  .object({
    title: z.string().trim().min(1, 'A document needs a title.'),
    description: z.string().trim().optional(),
    kind: z.enum(['file', 'link']),
    url: z.string().trim().optional(),
    filename: z.string().trim().optional(),
    stored: z.string().trim().optional(),
    mime: z.string().trim().optional(),
    size: z.string().trim().optional(),
  })
  .refine((v) => v.kind !== 'link' || !!v.url, {
    message: 'A link needs an address.',
    path: ['url'],
  })
  .refine((v) => v.kind !== 'link' || /^https?:\/\//i.test(v.url ?? ''), {
    message: 'The address has to start with http:// or https://',
    path: ['url'],
  });

function parse(formData: FormData) {
  const kindRaw = String(formData.get('kind') ?? 'file');
  return schema.safeParse({
    title: formData.get('title') ?? '',
    description: formData.get('description') ?? '',
    kind: kindRaw === 'link' ? 'link' : 'file',
    url: formData.get('url') ?? '',
    filename: formData.get('filename') ?? '',
    stored: formData.get('stored') ?? '',
    mime: formData.get('mime') ?? '',
    size: formData.get('size') ?? '',
  });
}

function dataFrom(v: z.infer<typeof schema>) {
  const size = v.size ? Number.parseInt(v.size, 10) : NaN;
  const isLink = v.kind === 'link';
  return {
    title: v.title,
    description: v.description || null,
    kind: v.kind,
    // A row is one thing or the other: keeping a stale `stored` on a row that
    // became a link is how a dead download button survives an edit.
    url: isLink ? v.url || null : null,
    filename: isLink ? null : v.filename || null,
    stored: isLink ? null : v.stored || null,
    mime: isLink ? null : v.mime || null,
    size: isLink || !Number.isFinite(size) || size < 0 ? null : size,
  };
}

export async function createDocument(_prev: string | null, formData: FormData) {
  const user = await requireUser();
  const parsed = parse(formData);
  if (!parsed.success) return parsed.error.issues[0]?.message ?? 'Could not save this document.';

  await prisma.document.create({
    data: { ...dataFrom(parsed.data), createdById: (user as { id?: string }).id ?? null },
  });
  revalidatePath('/documents');
  redirect('/documents');
}

export async function updateDocument(id: string, _prev: string | null, formData: FormData) {
  await requireUser();
  const parsed = parse(formData);
  if (!parsed.success) return parsed.error.issues[0]?.message ?? 'Could not save this document.';

  const exists = await prisma.document.findUnique({ where: { id }, select: { id: true } });
  if (!exists) return 'That document no longer exists.';

  await prisma.document.update({ where: { id }, data: dataFrom(parsed.data) });
  revalidatePath('/documents');
  revalidatePath(`/documents/${id}/edit`);
  redirect('/documents');
}

export async function deleteDocument(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  await prisma.document.delete({ where: { id } });
  revalidatePath('/documents');
  redirect('/documents');
}
