import { describe, expect, it } from 'vitest';
import { caretAfterFormat, detectCardType, formatCardNumber, formatExpiry, luhn } from './card';

describe('card utils', () => {
  it('detects brands', () => {
    expect(detectCardType('4242')).toBe('visa');
    expect(detectCardType('5555')).toBe('mastercard');
    expect(detectCardType('2221')).toBe('mastercard');
    expect(detectCardType('3782')).toBe('amex');
    expect(detectCardType('6011')).toBeNull();
  });
  it('formats 4-4-4-4 and amex 4-6-5, capping length', () => {
    expect(formatCardNumber('4242424242424242')).toBe('4242 4242 4242 4242');
    expect(formatCardNumber('42424242424242429999')).toBe('4242 4242 4242 4242');
    expect(formatCardNumber('378282246310005')).toBe('3782 822463 10005');
    expect(formatCardNumber('4242 42')).toBe('4242 42');
  });
  it('luhn', () => {
    expect(luhn('4242424242424242')).toBe(true);
    expect(luhn('4242424242424241')).toBe(false);
    expect(luhn('378282246310005')).toBe(true);
  });
  it('caret keeps digit count', () => {
    expect(caretAfterFormat('4242 4', 5)).toBe(6);
    expect(caretAfterFormat('4242 4242', 4)).toBe(4);
  });
  it('expiry formatting', () => {
    expect(formatExpiry('4')).toBe('04/');
    expect(formatExpiry('12')).toBe('12/');
    expect(formatExpiry('123')).toBe('12/3');
    expect(formatExpiry('12/345')).toBe('12/34');
    expect(formatExpiry('12', '12/')).toBe('12'); // backspace over "/"
  });
});
