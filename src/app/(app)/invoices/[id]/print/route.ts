import { auth } from '@/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user) return new Response('Unauthorized', { status: 401 });

  const { id } = await params;
  const pdfUrl = `/invoices/${id}/pdf`;

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Print invoice</title>
  <style>
    html, body { margin: 0; padding: 0; height: 100%; background: #f3f4f6; }
    iframe { width: 100%; height: 100vh; border: 0; display: block; }
  </style>
</head>
<body>
  <iframe id="pdfFrame" src="${pdfUrl}" title="Invoice"></iframe>
  <script>
    const frame = document.getElementById('pdfFrame');
    frame.addEventListener('load', () => {
      try {
        frame.contentWindow.focus();
        frame.contentWindow.print();
      } catch (e) {
        // Some browsers block cross-origin print() on PDF iframes — user can use the PDF viewer's print button.
      }
    });
  </script>
</body>
</html>`;

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'private, no-store',
    },
  });
}
