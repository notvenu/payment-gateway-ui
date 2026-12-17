import { describe, expect, it } from 'vitest';
import { convertAmount } from './format';

describe('convertAmount', () => {
  it('converts at 92 INR per USD', () => {
    expect(convertAmount('92', 'USD')).toBe('1.00');
    expect(convertAmount('4280.00', 'USD')).toBe('46.52');
    expect(convertAmount('46.52', 'INR')).toBe('4279.84');
  });
});
