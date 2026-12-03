'use client';

import { useState } from 'react';

// Открывает N fitotech-print:// URL-ов по одному, с pacing'ом между ними.
// PrintLabel.app на Mac'е обрабатывает каждый вызов независимо, тянет
// соответствующий PNG и выдаёт в Brother PT-P700. Без этого цикла пришлось
// бы распечатывать каждый картридж вручную.
//
// signedBaseUrl уже содержит sig=&exp= на партию; добавляем &cart=N по
// шагу. Base64URL-кодированный fitotech-print:// — формат, который ждёт
// PrintLabel.app (см. print-label.applescript).
//
// 2026-12-03: после экспериментов со склеиванием в одну ленту (PT-P700
// драйвер на Mac'е ужимал результат под фиксированную 60×24 длину
// этикетки, стикеры выходили микроскопические) — вернули per-cart флоу.
// Pacing 6 → 10 сек: на 6 иногда терялся 1 из N из-за дебаунса
// LaunchServices. 10 сек лучше покрывает цикл «cut + feed» ленты.
// После завершения отдельно показываем список с кнопками reprint — если
// одна всё-таки не ушла, оператор добивает её одним кликом.
const PACING_MS = 10000;

export function PrintDirectAllButton({
  signedBaseUrl,
  count,
}: {
  signedBaseUrl: string;
  count: number;
}) {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);

  const fireOne = (idx: number) => {
    const sep = signedBaseUrl.includes('?') ? '&' : '?';
    const urlForCart = `${signedBaseUrl}${sep}cart=${idx}`;
    const href = `fitotech-print://${toBase64Url(urlForCart)}`;
    // Anchor-click — надёжнейший способ дёрнуть custom URL scheme
    // (location.href ломается в Chrome внутри одного жеста).
    const a = document.createElement('a');
    a.href = href;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handle = () => {
    if (busy) return;
    setBusy(true);
    setProgress(0);
    setDone(false);
    let i = 0;
    const tick = () => {
      fireOne(i);
      setProgress(i + 1);
      i += 1;
      if (i < count) {
        setTimeout(tick, PACING_MS);
      } else {
        setTimeout(() => {
          setBusy(false);
          setDone(count > 1);
        }, 1500);
      }
    };
    tick();
  };

  const label = busy
    ? `Printing ${progress}/${count}…`
    : count === 1
      ? '⚡ Print direct'
      : `⚡ Print all (${count})`;

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={handle}
        disabled={busy}
        className="inline-flex items-center gap-2 rounded-lg bg-brand-700 px-4 min-h-11 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
        title="Prints straight to the Brother PT-P700 with no dialog. Needs PrintLabel.app installed."
      >
        {label}
      </button>

      {/* Пока печатаем — показываем простой прогресс. */}
      {busy && count > 1 && (
        <p className="text-xs text-gray-500">
          {progress} of {count} sent — ~{Math.ceil(((count - progress) * PACING_MS) / 1000)}s left
        </p>
      )}

      {/* После завершения батча — список с reprint на каждую позицию.
          Из-за дебаунса LaunchServices иногда одна из N всё же не уходит
          в принтер. Чекбокс плюс кнопка reprint позволяют оператору
          быстро добить недостающие, не гоняя всю партию заново. */}
      {done && count > 1 && (
        <div className="mt-1 w-full max-w-md rounded-lg border border-gray-200 bg-gray-50 p-3">
          <p className="mb-2 text-xs font-medium text-gray-700">
            Check the printer. If any sticker didn&apos;t come out — reprint it:
          </p>
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: count }, (_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => fireOne(i)}
                className="inline-flex min-h-9 items-center gap-1 rounded-md border border-gray-300 bg-white px-2 py-1 text-xs font-medium text-gray-700 hover:bg-brand-50 hover:text-brand-700 hover:border-brand-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                title={`Reprint cartridge #${i + 1}`}
              >
                ↻ #{i + 1}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setDone(false)}
            className="mt-2 inline-flex min-h-9 items-center text-xs font-medium text-gray-500 hover:text-gray-700"
          >
            Hide — all printed fine
          </button>
        </div>
      )}
    </div>
  );
}

function toBase64Url(s: string): string {
  // btoa handles ASCII — signed URLs are pure ASCII, so this is safe here.
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
