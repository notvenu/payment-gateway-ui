import { describe, expect, it } from 'vitest';
import {
  isFormValid,
  validateAmount,
  validateCvv,
  validateExpiry,
  validateName,
  validateNumber,
} from './validation';

const now = new Date(2026, 5, 15); // June 2026

describe('validation', () => {
  it('expiry: past, current month, invalid month', () => {
    expect(validateExpiry('05/26', now)?.message).toBe('Card has expired');
    expect(validateExpiry('06/26', now)).toBeNull();
    expect(validateExpiry('12/25', now)?.message).toBe('Card has expired');
    expect(validateExpiry('13/30', now)?.message).toBe('Invalid month');
    expect(validateExpiry('1', now)?.definitive).toBe(false);
  });
  it('number', () => {
    expect(validateNumber('4242 4242 4242 4242')).toBeNull();
    expect(validateNumber('4242 4242 4242 4241')?.message).toBe('Card number is invalid');
    expect(validateNumber('4242')?.definitive).toBe(false);
    expect(validateNumber('6011 1111 1111 1117')?.message).toMatch(/Visa/);
  });
  it('cvv depends on brand', () => {
    expect(validateCvv('123', 'visa')).toBeNull();
    expect(validateCvv('123', 'amex')?.message).toMatch(/4 digits/);
    expect(validateCvv('1234', 'amex')).toBeNull();
  });
  it('amount', () => {
    expect(validateAmount('10.50')).toBeNull();
    expect(validateAmount('10.505')?.message).toBe('Max 2 decimal places');
    expect(validateAmount('0')).not.toBeNull();
    expect(validateAmount('2000000')?.message).toBe('Maximum is ₹10,00,000.00');
    expect(validateAmount('10000', 'USD')).toBeNull();
    expect(validateAmount('10001', 'USD')?.message).toBe('Maximum is $10,000.00');
  });
  it('name', () => {
    expect(validateName('A')).not.toBeNull();
    expect(validateName('Asha Rao')).toBeNull();
    expect(validateName('R2D2')?.definitive).toBe(true);
  });
  it('whole form', () => {
    const ok = {
      name: 'Asha Rao',
      number: '4242 4242 4242 4242',
      expiry: '12/30',
      cvv: '123',
      amount: '100',
      currency: 'INR' as const,
    };
    expect(isFormValid(ok, now)).toBe(true);
    expect(isFormValid({ ...ok, cvv: '' }, now)).toBe(false);
  });
});
