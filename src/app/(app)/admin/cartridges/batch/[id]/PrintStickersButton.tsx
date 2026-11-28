'use client';

import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';

// Mac Safari + Chrome render PDFs in a built-in viewer that responds to
// window.print() — we load the stickers PDF in a hidden iframe and trigger
// print() the moment it finishes loading. This bypasses the usual "open in
// new tab → manually press ⌘P" detour and lands the operator straight in
// the system print dialog.
export function PrintStickersButton({ url, count }: { url: string; count: number }) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [loading, setLoading] = useState(false);

  const handle = () => {
    setLoading(true);
    let iframe = iframeRef.current;
    if (!iframe) {
      iframe = document.createElement('iframe');
      // Off-screen but layout-present — iOS Safari has bugs with display:none
      // iframes that prevent contentWindow.print() from firing.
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
      // Brief delay — Safari needs a tick after onload before the PDF
      // viewer is actually ready to accept print().
      setTimeout(() => {
        try {
          iframe!.contentWindow?.focus();
          iframe!.contentWindow?.print();
        } catch {
          // Fallback if the browser blocks programmatic print on PDFs —
          // open in a tab and let the user press ⌘P themselves.
          window.open(url, '_blank');
        }
        setLoading(false);
      }, 250);
    };
    // Cache-bust so re-prints always reload.
    iframe.src = url + (url.includes('?') ? '&' : '?') + '_=' + Date.now();
  };

  return (
    <Button size="md" onClick={handle} disabled={loading}>
      {loading ? 'Opening the print dialog…' : `Print ${count} stickers`}
    </Button>
  );
}
