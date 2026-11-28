import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { OFFICE_TASK_WHERE } from '@/lib/task-scope';
import { serveStoredFile } from '@/lib/uploads';

// GET /tasks/<taskId>/attachments/<id>            — open it
// GET /tasks/<taskId>/attachments/<id>?download=1 — save it
//
// The attachment is looked up *through* its task, with the same office-task
// scope the task page uses, so the URL cannot be used to reach a file hanging
// off a row this part of the app does not own.

export const dynamic = 'force-dynamic';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string; attachmentId: string }> },
) {
  const session = await auth();
  if (!session?.user) {
    return new Response('Sign in to open this file.\n', {
      status: 401,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  }

  const { id, attachmentId } = await params;
  const attachment = await prisma.taskAttachment.findFirst({
    where: { id: attachmentId, taskId: id, task: OFFICE_TASK_WHERE },
    select: { stored: true, filename: true, mime: true },
  });

  if (!attachment) {
    return new Response('There is no attachment with that address on this task.\n', {
      status: 404,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  }

  const download = new URL(req.url).searchParams.has('download');
  return serveStoredFile(attachment, { download });
}
