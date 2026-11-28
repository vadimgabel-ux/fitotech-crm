'use client';

import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';

// Loads the invoice PDF into a hidden off-screen iframe and triggers
// window.print() on its contentWindow once the PDF is rendered. Mac Safari
// + Chrome both render PDFs in their built-in viewer which accepts print()
// — so the user lands straight in the system print dialog without a new
// tab/window detour. Falls back to opening the PDF in a tab if the browser
// blocks programmatic print.
export function PrintButton({ pdfUrl }: { pdfUrl: string }) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [loading, setLoading] = useState(false);

  function handlePrint() {
    if (loading) return;
    setLoading(true);
    let iframe = iframeRef.current;
    if (!iframe) {
      iframe = document.createElement('iframe');
      // Off-screen but in-flow — display:none iframes don't fire onload
      // reliably for PDFs in Safari.
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.style.opacity = '0';
      iframe.style.pointerEvents = 'none';
      document.body.appendChild(iframe);
      iframeRef.current = iframe;
    }
    iframe.onload = () => {
      // Brief tick — Safari's PDF viewer needs a moment after onload
      // before contentWindow.print() works.
      setTimeout(() => {
        try {
          iframe!.contentWindow?.focus();
          iframe!.contentWindow?.print();
        } catch {
          window.open(pdfUrl, '_blank');
        }
        setLoading(false);
      }, 250);
    };
    iframe.src = pdfUrl + (pdfUrl.includes('?') ? '&' : '?') + '_=' + Date.now();
  }

  return (
    <Button type="button" onClick={handlePrint} variant="secondary" size="md" disabled={loading}>
      {loading ? 'Opening the print dialog…' : 'Print'}
    </Button>
  );
}
