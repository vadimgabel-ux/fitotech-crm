'use client';

import { useState } from 'react';

// Opens N fitotech-print:// URLs in sequence, one per cartridge in the batch.
// PrintLabel.app on Mac processes each invocation independently, curling the
// per-cartridge PNG and lpr'ing it to Brother PT-P700. Without this, the user
// had to print each cartridge individually, and operators were duplicating
// sticker #0 onto every cartridge — breaking ArUco uniqueness in the field.
//
// signedBaseUrl already carries sig=&exp= for the batch; we append &cart=N
// per iteration. The base64url-encoded fitotech-print:// URL is what
// PrintLabel.app on the Mac expects (see /tmp/print-label.applescript).
export function PrintDirectAllButton({
  signedBaseUrl,
  count,
}: {
  signedBaseUrl: string;
  count: number;
}) {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);

  const handle = () => {
    if (busy) return;
    setBusy(true);
    setProgress(0);
    let i = 0;
    const tick = () => {
      const sep = signedBaseUrl.includes('?') ? '&' : '?';
      const urlForCart = `${signedBaseUrl}${sep}cart=${i}`;
      const href = `fitotech-print://${toBase64Url(urlForCart)}`;
      // Anchor-click is the most reliable cross-browser way to invoke a
      // custom URL scheme (location.href works in Safari but not always in
      // Chrome inside the same gesture).
      const a = document.createElement('a');
      a.href = href;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setProgress(i + 1);
      i += 1;
      if (i < count) {
        // 6s pacing (было 4s → 3 из 4 всё равно доходили). macOS LaunchServices
        // агрессивно схлопывает повторные вызовы одной custom-URL-схемы, если
        // предыдущий invocation ещё висит. Brother PT-P700 физически печатает
        // 24-мм ленту ~4 сек с cut'ом, плюс сеть — 6 сек надёжно.
        setTimeout(tick, 6000);
      } else {
        setTimeout(() => { setBusy(false); setProgress(0); }, 1500);
      }
    };
    tick();
  };

  const label = busy
    ? `Печатаем ${progress}/${count}…`
    : count === 1
      ? '⚡ Print direct'
      : `⚡ Print all (${count})`;

  return (
    <button
      type="button"
      onClick={handle}
      disabled={busy}
      className="inline-flex items-center gap-2 rounded-lg bg-brand-700 px-4 min-h-11 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
      title="Prints straight to the Brother PT-P700 with no dialog. Needs PrintLabel.app installed."
    >
      {label}
    </button>
  );
}

function toBase64Url(s: string): string {
  // btoa handles ASCII — signed URLs are pure ASCII, so this is safe here.
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
