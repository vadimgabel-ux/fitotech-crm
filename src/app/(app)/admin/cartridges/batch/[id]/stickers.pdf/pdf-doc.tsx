// PDF document for cartridge stickers. Два layout'а:
//
//   1) ArUco (legacy) — 60×24мм, две метки + текст справа. Живёт для
//      картриджей выпущенных до перехода на Code128 (у них code=null).
//
//   2) Code128 (Format B) — 50×20мм, название культуры / штрих / текст кода.
//      Новый формат: сканируется по scan-line, терпит наклон и загиб,
//      сгенерирован через src/lib/code128.ts (без внешних библиотек).
//
// Роутер сам выбирает layout по наличию cartridge.code.
//
// Обе страницы объявлены как landscape (W>H) и с orientation="landscape",
// чтобы Brother PT-P700 driver не поворачивал контент к portrait paper.

import { Document, Page, View, Text, Image, StyleSheet, Svg, Rect } from '@react-pdf/renderer';
import { barcodeRects, barcodeModuleCount } from '@/lib/code128';
import { ALPHA_TO_NUMERIC } from '@/lib/crop-codes';

const MM = 2.835;          // 1 mm = 2.835 PDF points
const TAPE_W_MM = 60;      // strip length
const TAPE_H_MM = 24;      // strip width = tape width
const MARKER_MM = 22;      // each ArUco — 22×22mm (+10% area over old 20 for CV margin)

const PADDING_LEFT = 0.5;
const MARKER_GAP = 0.5;
const TEXT_LEFT = PADDING_LEFT + MARKER_MM + MARKER_GAP + MARKER_MM + 1;

const styles = StyleSheet.create({
  page: { width: TAPE_W_MM * MM, height: TAPE_H_MM * MM, padding: 0 },
  markerL: {
    position: 'absolute',
    left: PADDING_LEFT * MM,
    top: ((TAPE_H_MM - MARKER_MM) / 2) * MM,
    width: MARKER_MM * MM,
    height: MARKER_MM * MM,
    objectFit: 'contain',
  },
  markerR: {
    position: 'absolute',
    left: (PADDING_LEFT + MARKER_MM + MARKER_GAP) * MM,
    top: ((TAPE_H_MM - MARKER_MM) / 2) * MM,
    width: MARKER_MM * MM,
    height: MARKER_MM * MM,
    objectFit: 'contain',
  },
  textBox: {
    position: 'absolute',
    left: TEXT_LEFT * MM,
    right: 1 * MM,
    top: 2 * MM,
    bottom: 2 * MM,
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  plantName:  { fontSize: 8,  color: '#000', fontWeight: 700, textAlign: 'left', marginBottom: 1 },
  validUntil: { fontSize: 6,  color: '#000', textAlign: 'left', marginBottom: 0.5 },
  batchCode:  { fontSize: 5,  color: '#000', textAlign: 'left', marginBottom: 0.5 },
  pairId:     { fontSize: 5,  color: '#000', textAlign: 'left' },
});

export type StickerInput = {
  arucoIdL: number;
  arucoIdR: number;
  fileL: string;
  fileR: string;
  plantName: string;
  expiresAt: Date | string;
  batchCode: string;
  // Опциональный Code128. Если есть — стикер печатается новым layout'ом.
  code?: string | null;
};

// ── Code128 sticker v3 (Format B — 50×20mm) ──────────────────────────────
// Штрих во всю верхнюю часть, снизу две подписи: культура (жирным) и
// код + партия + expiry одной строкой. Более 2 Text-блоков над крупным Svg
// валит react-pdf в heap OOM на нашем 1 GB контейнере (2026-08-26).
// Кириллицу тоже не используем — Helvetica без cyr glyphs вешает fontkit.
// 2026-08-28: расширили с 50 → 80 mm. Модули стали в 1.6× шире
// (~2.5 px в кадре M60 вместо 1.5 px), это даёт pyzbar шанс прочитать
// штрих даже на переднем ребре трея под перспективой.
// 2026-09-02: page height 20 → 24 mm под физическую ширину ленты
// Brother PT-P700 TZe-24. При 20 mm принтер печатал в центр 24-мм ленты
// и оставлял по 2 мм пустоты сверху и снизу.
const CODE_TAPE_W_MM = 80;
const CODE_TAPE_H_MM = 24;

const codeStyles = StyleSheet.create({
  page: { width: CODE_TAPE_W_MM * MM, height: CODE_TAPE_H_MM * MM, padding: 0 },
  // Штрих занимает 19 mm из 24 mm (79%), под ним 5 mm — заметный жирный
  // crop и мельче info. Принтер печатает от края до края ленты.
  barcodeBox: {
    position: 'absolute',
    top: 0.3 * MM,
    left: 2 * MM,
    right: 2 * MM,
    height: 19 * MM,
  },
  cropName: {
    position: 'absolute',
    top: 19 * MM,
    left: 0, right: 0,
    fontSize: 8,
    color: '#000',
    textAlign: 'center',
  },
  infoLine: {
    position: 'absolute',
    top: 21.5 * MM,
    left: 0, right: 0,
    fontSize: 5.5,
    color: '#000',
    textAlign: 'center',
    letterSpacing: 0.2,
  },
});

function Code128Sticker({
  code, plantName, batchCode, expiresAt,
}: {
  code: string;
  plantName: string;
  batchCode: string;
  expiresAt: Date | string;
}) {
  // Кодируем в штрихе не «RG-002», а компактный 6-значный numeric «110002»
  // (Code128 subset C — 2 цифры в 1 модуле-symbol). 68 модулей вместо 101,
  // модуль в 1.5× шире → читается на M60-фото где стикер занимает ~150 px.
  // Для человека под штрихом остаётся исходный «RG-002».
  // Ошибка отсутствия prefix'а не должна валить рендер — падаем обратно на
  // Code128B того же alpha-кода.
  let barcodeText = code;
  const m = /^([A-Z]{2})-(\d{3})$/.exec(code);
  if (m) {
    const num = ALPHA_TO_NUMERIC[m[1]];
    if (num) barcodeText = num + m[2].padStart(4, '0');
  }
  const rects = barcodeRects(barcodeText);
  const modules = barcodeModuleCount(barcodeText);
  const barcodeWmm = CODE_TAPE_W_MM - 4;
  const barcodeHmm = 19;
  const shortBatch = String(batchCode || '').replace(/^B-\d{4}-/, '');
  return (
    <Page
      size={{ width: CODE_TAPE_W_MM * MM, height: CODE_TAPE_H_MM * MM }}
      style={codeStyles.page}
    >
      <View style={codeStyles.barcodeBox}>
        <Svg
          viewBox={`0 0 ${modules} ${barcodeHmm}`}
          preserveAspectRatio="none"
          width={barcodeWmm * MM}
          height={barcodeHmm * MM}
        >
          {rects.map((r, i) => (
            <Rect key={i} x={r.x} y={0} width={r.width} height={barcodeHmm} fill="#000" />
          ))}
        </Svg>
      </View>
      <Text style={codeStyles.cropName}>{plantName}</Text>
      <Text style={codeStyles.infoLine}>{code} - {shortBatch} - exp {fmtExpiry(expiresAt)}</Text>
    </Page>
  );
}

function fmtExpiry(d: Date | string): string {
  const date = typeof d === 'string' ? new Date(d) : d;
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yy = String(date.getFullYear()).slice(-2);
  return `${dd}.${mm}.${yy}`;
}

export function StickerTape({ cartridges }: { cartridges: StickerInput[] }) {
  return (
    <Document>
      {cartridges.map((c) => {
        // Новый формат: cartridge.code задан → печатаем Code128 layout.
        if (c.code) {
          return (
            <Code128Sticker
              key={c.code}
              code={c.code}
              plantName={c.plantName}
              batchCode={c.batchCode}
              expiresAt={c.expiresAt}
            />
          );
        }
        // Legacy формат: ArUco pair layout.
        return (
          <Page
            key={`${c.arucoIdL}-${c.arucoIdR}`}
            size={{ width: TAPE_W_MM * MM, height: TAPE_H_MM * MM }}
            style={styles.page}
          >
            <Image src={c.fileL} style={styles.markerL} />
            <Image src={c.fileR} style={styles.markerR} />
            <View style={styles.textBox}>
              <Text style={styles.plantName}>{c.plantName}</Text>
              <Text style={styles.validUntil}>valid: {fmtExpiry(c.expiresAt)}</Text>
              <Text style={styles.batchCode}>{c.batchCode}</Text>
              <Text style={styles.pairId}>#{c.arucoIdL}/{c.arucoIdR}</Text>
            </View>
          </Page>
        );
      })}
    </Document>
  );
}
