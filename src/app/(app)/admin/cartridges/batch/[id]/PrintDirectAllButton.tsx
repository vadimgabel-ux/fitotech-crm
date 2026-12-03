'use client';

import { useState } from 'react';

// Один fitotech-print:// на всю партию. Сервер склеивает N наклеек в одну
// непрерывную PNG-ленту, PrintLabel.app на Mac'е делает ровно одно lpr в
// Brother PT-P700 — один print job, один диалог LaunchServices, никакой
// гонки «Mac проглотил 1 из 4 вызовов». Операционист режет 24-мм ленту
// руками между наклейками (24 мм / штука).
//
// Было (до 2026-12-03): N независимых fitotech-print:// вызовов с pacing'ом
// 6 сек между каждым. Даже с задержкой LaunchServices схлопывал иногда один
// вызов из четырёх, и ArUco-пара терялась физически. Плюс каждый вызов —
// отдельный диалог на разрешение открыть custom URL scheme.
export function PrintDirectAllButton({
  signedBaseUrl,
  count,
}: {
  signedBaseUrl: string;
  count: number;
}) {
  const [busy, setBusy] = useState(false);

  const handle = () => {
    if (busy) return;
    setBusy(true);
    // Единственный вызов: сервер отдаст одну длинную PNG на всю партию.
    const sep = signedBaseUrl.includes('?') ? '&' : '?';
    const tapeUrl = `${signedBaseUrl}${sep}all=1`;
    const href = `fitotech-print://${toBase64Url(tapeUrl)}`;
    const a = document.createElement('a');
    a.href = href;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Отпускаем кнопку через небольшой интервал, чтобы не словить
    // повторный тап пока PrintLabel.app тянет PNG.
    setTimeout(() => setBusy(false), 1500);
  };

  const label = busy
    ? 'Sending to printer…'
    : count === 1
      ? '⚡ Print direct'
      : `⚡ Print tape (${count})`;

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={handle}
        disabled={busy}
        className="inline-flex items-center gap-2 rounded-lg bg-brand-700 px-4 min-h-11 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
        title="Один print job на всю партию — одной 24-мм лентой. Резать между стикерами вручную."
      >
        {label}
      </button>
      {count > 1 && (
        <p className="max-w-xs text-xs text-gray-500">
          Goes as one tape {Math.round(count * 24)} mm long — cut between stickers by hand.
        </p>
      )}
    </div>
  );
}

function toBase64Url(s: string): string {
  // btoa handles ASCII — signed URLs are pure ASCII, so this is safe here.
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
