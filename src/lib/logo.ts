import { readFileSync } from 'node:fs';
import path from 'node:path';

let cached: Buffer | null = null;

export function loadInvoiceLogo(): Buffer | null {
  if (cached) return cached;
  try {
    const filePath = path.join(process.cwd(), 'public', 'images', 'logo.png');
    cached = readFileSync(filePath);
    return cached;
  } catch {
    return null;
  }
}
