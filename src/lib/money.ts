export const centsToEur = (cents: number) =>
  (cents / 100).toLocaleString('en-IE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
  });

export const gramsToKg = (grams: number) =>
  (grams / 1000).toLocaleString('en-IE', {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  }) + ' kg';

export const kgToGrams = (kg: number) => Math.round(kg * 1000);
