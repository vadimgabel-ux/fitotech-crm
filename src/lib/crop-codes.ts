// Alpha ↔ numeric маппинг префиксов культур для компактного Code128 штриха.
//
// В БД `Cartridge.code` хранится в человекочитаемом виде «RG-002». Но в
// штрих печатается numeric form «110002» (2-digit culture + 4-digit serial),
// потому что Code128 subset C кодирует пары цифр в 1 modul-symbol, что
// даёт ~33% экономии на 6-digit коде против 6-char alpha кода.
//
// Порядок здесь должен совпадать с `PlantType.codePrefix` в БД (см. миграцию
// 2026-08-19 «backfill codePrefix»). Числа 01-15 назначены в алфавитном
// порядке названий культур; новые добавлять по возрастанию, не переставлять.

export const ALPHA_TO_NUMERIC: Record<string, string> = {
  AN: '01',   // Aneth
  BA: '02',   // Basilic
  BO: '03',   // Borage
  BR: '04',   // Brocoli
  CH: '05',   // Chou Rave
  CO: '06',   // Coriandre
  CR: '07',   // Cresson
  MO: '08',   // Moutarde
  PO: '09',   // Pois
  PB: '10',   // Pois BlueTooth
  RG: '11',   // Radis Green
  RR: '12',   // Radis Red
  TE: '13',   // Test
  TH: '14',   // Thym
  TO: '15',   // Tournesol
};

export const NUMERIC_TO_ALPHA: Record<string, string> = Object.fromEntries(
  Object.entries(ALPHA_TO_NUMERIC).map(([a, n]) => [n, a]),
);

// «110042» → «RG-042». Возвращает null если prefix неизвестен или формат
// невалидный — вызывающий должен упасть тихо и попробовать as-is.
export function numericToAlphaCode(numeric: string): string | null {
  if (!/^\d{6}$/.test(numeric)) return null;
  const alpha = NUMERIC_TO_ALPHA[numeric.slice(0, 2)];
  if (!alpha) return null;
  const serial = numeric.slice(2).replace(/^0+/, '').padStart(3, '0');
  return `${alpha}-${serial}`;
}
