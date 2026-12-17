import { INR_PER_USD } from '../config';
import type { Currency } from '../types';

export const formatMoney = (amount: number, currency: Currency): string =>
  new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
  }).format(amount);

export const formatDate = (iso: string): string =>
  new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(iso),
  );

export const shortId = (id: string): string => id.slice(0, 8);

/** Convert an amount string between currencies at the fixed demo rate, to 2 decimals. */
export const convertAmount = (amount: string, to: Currency): string => {
  const n = Number(amount);
  return (to === 'USD' ? n / INR_PER_USD : n * INR_PER_USD).toFixed(2);
};
