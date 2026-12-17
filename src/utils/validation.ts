import type { CardType, Currency, FieldName, PaymentFormValues } from '../types';
import { formatMoney } from './format';
import { cardLength, cvvLength, detectCardType, digitsOnly, luhn } from './card';

export const MAX_AMOUNT = { INR: 1_000_000, USD: 10_000 } as const; // roughly the same size at the demo rate

/**
 * Each validator returns a message or null, plus whether the error is
 * "definitive" (shown while typing) or just "incomplete" (shown on blur only).
 */
export interface FieldError {
  message: string;
  definitive: boolean;
}
type R = FieldError | null;
const err = (message: string, definitive: boolean): FieldError => ({ message, definitive });

export const validateName = (v: string): R => {
  const t = v.trim();
  if (!/^[A-Za-z .'-]*$/.test(v)) return err('Use letters only', true);
  if (t.length < 2) return err('Enter the name as shown on the card', false);
  if (t.length > 26) return err('Name is too long', true);
  return null;
};

export const validateNumber = (v: string): R => {
  const d = digitsOnly(v);
  if (!d) return err('Enter your card number', false);
  const type = detectCardType(d);
  if (d.length >= 2 && !type) return err('We accept Visa, Mastercard and Amex', true);
  if (d.length < cardLength(type)) return err('Card number is incomplete', false);
  if (!luhn(d)) return err('Card number is invalid', true);
  return null;
};

export function validateExpiry(v: string, now = new Date()): R {
  if (!/^\d{2}\/\d{2}$/.test(v)) return err('Use MM/YY', false);
  const mm = Number(v.slice(0, 2));
  const yy = Number(v.slice(3));
  if (mm < 1 || mm > 12) return err('Invalid month', true);
  const curYY = now.getFullYear() % 100;
  const curMM = now.getMonth() + 1;
  if (yy < curYY || (yy === curYY && mm < curMM)) return err('Card has expired', true);
  return null;
}

export const validateCvv = (v: string, type: CardType | null): R => {
  const need = cvvLength(type);
  if (!/^\d*$/.test(v)) return err('Digits only', true);
  if (v.length < need) {
    return err(type === 'amex' ? 'CVV must be 4 digits for Amex' : 'CVV must be 3 digits', false);
  }
  return null;
};

export const validateAmount = (v: string, currency: Currency = 'INR'): R => {
  if (!v) return err('Enter an amount', false);
  if (!/^\d*\.?\d*$/.test(v)) return err('Enter a valid amount', true);
  if (/\.\d{3,}$/.test(v)) return err('Max 2 decimal places', true);
  const n = Number(v);
  if (!(n > 0)) return err('Amount must be greater than 0', false);
  if (n > MAX_AMOUNT[currency]) return err(`Maximum is ${formatMoney(MAX_AMOUNT[currency], currency)}`, true);
  return null;
};

export function validateAll(
  v: PaymentFormValues,
  now = new Date(),
): Record<FieldName, FieldError | null> {
  const type = detectCardType(digitsOnly(v.number));
  return {
    name: validateName(v.name),
    number: validateNumber(v.number),
    expiry: validateExpiry(v.expiry, now),
    cvv: validateCvv(v.cvv, type),
    amount: validateAmount(v.amount, v.currency),
  };
}

export const isFormValid = (v: PaymentFormValues, now = new Date()): boolean =>
  Object.values(validateAll(v, now)).every((e) => e === null);
