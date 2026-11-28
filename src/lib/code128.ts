// Минимальный Code128 subset B encoder. Возвращает строку из '1'/'0' —
// каждый '1' = чёрный модуль, '0' = белый. Плюс helper, склеивающий
// подряд идущие '1' в react-pdf <Rect> элементы (для SVG-render в PDF).
//
// Только subset B: ASCII 32..126. Наши коды формата "RG-042" полностью
// в subset B, никаких переключений C/A не нужно. Если формат когда-то
// расширится (например длинные numeric — subset C сжимает вдвое), меняем
// здесь и в барcode-детекторе (aruco-detect/main.py) одновременно.

const PATTERNS = [
  "11011001100","11001101100","11001100110","10010011000","10010001100",
  "10001001100","10011001000","10011000100","10001100100","11001001000",
  "11001000100","11000100100","10110011100","10011011100","10011001110",
  "10111001100","10011101100","10011100110","11001110010","11001011100",
  "11001001110","11011100100","11001110100","11101101110","11101001100",
  "11100101100","11100100110","11101100100","11100110100","11100110010",
  "11011011000","11011000110","11000110110","10100011000","10001011000",
  "10001000110","10110001000","10001101000","10001100010","11010001000",
  "11000101000","11000100010","10110111000","10110001110","10001101110",
  "10111011000","10111000110","10001110110","11101110110","11010001110",
  "11000101110","11011101000","11011100010","11011101110","11101011000",
  "11101000110","11100010110","11101101000","11101100010","11100011010",
  "11101111010","11001000010","11110001010","10100110000","10100001100",
  "10010110000","10010000110","10000101100","10000100110","10110010000",
  "10110000100","10011010000","10011000010","10000110100","10000110010",
  "11000010010","11001010000","11110111010","11000010100","10001111010",
  "10100111100","10010111100","10010011110","10111100100","10011110100",
  "10011110010","11110100100","11110010100","11110010010","11011011110",
  "11011110110","11110110110","10101111000","10100011110","10001011110",
  "10111101000","10111100010","11110101000","11110100010","10111011110",
  "10111101110","11101011110","11110101110","11010000100","11010010000",
  "11010011100",
];
const STOP = "1100011101011";
const START_B = 104;
const START_C = 105;   // Code128 subset C — только числа, 2 цифры на symbol

export function encodeCode128B(text: string): string {
  const codes: number[] = [START_B];
  for (const ch of text) {
    const v = ch.charCodeAt(0) - 32;
    if (v < 0 || v > 94) throw new Error(`Code128B out of range: '${ch}'`);
    codes.push(v);
  }
  let checksum = START_B;
  for (let i = 1; i < codes.length; i++) checksum += i * codes[i];
  codes.push(checksum % 103);
  let bars = "";
  for (const c of codes) bars += PATTERNS[c];
  bars += STOP;
  return bars;
}

// Code128 subset C — только парные цифры, 2 цифры кодируются в 1 symbol
// (11 модулей). Для «110042» (6 цифр) выходит 3 data-symbol + start + check
// + stop = 68 модулей против 101 у Code128B("RG-002"). Модуль в кадре
// становится в 1.5× шире, что критично для мелких стикеров M60.
export function encodeCode128C(digits: string): string {
  if (!/^\d+$/.test(digits) || digits.length % 2 !== 0) {
    throw new Error(`Code128C requires even-length numeric string, got: '${digits}'`);
  }
  const codes: number[] = [START_C];
  for (let i = 0; i < digits.length; i += 2) {
    codes.push(parseInt(digits.slice(i, i + 2), 10));
  }
  let checksum = START_C;
  for (let i = 1; i < codes.length; i++) checksum += i * codes[i];
  codes.push(checksum % 103);
  let bars = "";
  for (const c of codes) bars += PATTERNS[c];
  bars += STOP;
  return bars;
}

// Схлопывает подряд идущие '1' в прямоугольники [x, width] в модулях.
// Полезно для рендера в react-pdf <Rect> (меньше нод — меньше PDF).
// Если `text` — чётная строка цифр, автоматически используем subset C
// (в 1.5× меньше модулей на цифровой код).
export function barcodeRects(text: string): { x: number; width: number }[] {
  const bars = /^\d+$/.test(text) && text.length % 2 === 0
    ? encodeCode128C(text)
    : encodeCode128B(text);
  const rects: { x: number; width: number }[] = [];
  let i = 0;
  while (i < bars.length) {
    if (bars[i] === "1") {
      let j = i;
      while (j < bars.length && bars[j] === "1") j++;
      rects.push({ x: i, width: j - i });
      i = j;
    } else i++;
  }
  return rects;
}

export function barcodeModuleCount(text: string): number {
  const bars = /^\d+$/.test(text) && text.length % 2 === 0
    ? encodeCode128C(text)
    : encodeCode128B(text);
  return bars.length;
}
