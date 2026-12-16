import type { CardType } from '../types';

export const digitsOnly = (s: string): string => s.replace(/\D/g, '');

export function detectCardType(digits: string): CardType | null {
  if (/^3[47]/.test(digits)) return 'amex';
  if (/^4/.test(digits)) return 'visa';
  if (/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(digits)) return 'mastercard';
  return null;
}

export const cardLength = (type: CardType | null): number => (type === 'amex' ? 15 : 16);
export const cvvLength = (type: CardType | null): number => (type === 'amex' ? 4 : 3);

/** Groups 4-4-4-4 (Amex 4-6-5). Input may contain any characters. */
export function formatCardNumber(raw: string): string {
  const d = digitsOnly(raw);
  const type = detectCardType(d);
  const trimmed = d.slice(0, cardLength(type));
  const groups = type === 'amex' ? [4, 6, 5] : [4, 4, 4, 4];
  const parts: string[] = [];
  let i = 0;
  for (const g of groups) {
    if (i >= trimmed.length) break;
    parts.push(trimmed.slice(i, i + g));
    i += g;
  }
  return parts.join(' ');
}

export function luhn(digits: string): boolean {
  let sum = 0;
  let dbl = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48;
    if (dbl) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    dbl = !dbl;
  }
  return digits.length > 0 && sum % 10 === 0;
}

/** Caret position after reformatting: keep the same count of digits to its left. */
export function caretAfterFormat(formatted: string, digitsBeforeCaret: number): number {
  if (digitsBeforeCaret <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < formatted.length; i++) {
    if (/\d/.test(formatted[i])) seen++;
    if (seen === digitsBeforeCaret) return i + 1;
  }
  return formatted.length;
}

/** "4" -> "04/", "123" -> "12/3", "12/345" -> "12/34". Backspacing over "/" works since caller passes previous value. */
export function formatExpiry(raw: string, prev = ''): string {
  let d = digitsOnly(raw).slice(0, 4);
  if (d.length === 1 && Number(d) > 1) d = '0' + d;
  if (d.length < 2) return d;
  const isDeleting = raw.length < prev.length;
  if (d.length === 2 && isDeleting) return d;
  return `${d.slice(0, 2)}/${d.slice(2)}`;
}
