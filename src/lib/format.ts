import type { CurrencyCode } from '../types/velte.ts';

export function resolveEffectiveCurrency(
  priceTzs: number,
  priceUsd: number,
  preferred: CurrencyCode
): CurrencyCode {
  const hasTzs = Number(priceTzs) > 0;
  const hasUsd = Number(priceUsd) > 0;
  if (preferred === 'USD') {
    if (hasUsd) return 'USD';
    if (hasTzs) return 'TZS';
    return 'USD';
  }
  if (hasTzs) return 'TZS';
  if (hasUsd) return 'USD';
  return 'TZS';
}

export function formatMoney(
  priceTzs: number,
  priceUsd: number,
  currency: CurrencyCode
): string {
  const effective = resolveEffectiveCurrency(priceTzs, priceUsd, currency);
  if (effective === 'TZS') {
    return `TZS ${Math.round(Number(priceTzs) || 0).toLocaleString('en-US')}`;
  }
  return `$${Number(priceUsd || 0).toFixed(2)} USD`;
}

export function formatSingleCurrency(amount: number, currency: CurrencyCode): string {
  if (currency === 'TZS') {
    return `TZS ${Math.round(amount).toLocaleString('en-US')}`;
  }
  return `$${Number(amount).toFixed(2)} USD`;
}

export function cleanOptionalText(raw?: string | null): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  // Strip placeholder single punctuation artifacts like "." or "-" or "—"
  if (/^[.\-—–_•·]+$/.test(trimmed)) return '';
  return trimmed;
}

export function buildClientWhatsAppUrl(
  whatsappNumber: string,
  message: string
): string | null {
  const digits = whatsappNumber.replace(/[^\d]/g, '');
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export const VIEW_TYPE_LABELS: Record<string, string> = {
  front: 'Front View',
  back: 'Back View',
  side: 'Side View',
  detail: 'Fabric Detail',
  closeup: 'Close-up',
};
