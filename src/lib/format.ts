import type { CurrencyCode } from '../types/velte.ts';

export function formatMoney(
  priceTzs: number,
  priceUsd: number,
  currency: CurrencyCode
): string {
  if (currency === 'TZS') {
    return `TZS ${Math.round(priceTzs).toLocaleString('en-US')}`;
  }
  return `$${Number(priceUsd).toFixed(2)} USD`;
}

export function formatSingleCurrency(amount: number, currency: CurrencyCode): string {
  if (currency === 'TZS') {
    return `TZS ${Math.round(amount).toLocaleString('en-US')}`;
  }
  return `$${Number(amount).toFixed(2)} USD`;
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
  detail: 'Detail View',
};
