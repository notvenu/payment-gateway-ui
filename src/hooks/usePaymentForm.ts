import { useCallback, useMemo, useState } from 'react';
import type { CardType, FieldName, PaymentFormValues } from '../types';
import { detectCardType, digitsOnly, formatCardNumber, formatExpiry } from '../utils/card';
import { MERCHANT } from '../config';
import { validateAll } from '../utils/validation';

export const EMPTY_FORM: PaymentFormValues = {
  name: '',
  number: '',
  expiry: '',
  cvv: '',
  amount: MERCHANT.amount,
  currency: 'INR',
};

type Flags = Partial<Record<FieldName, boolean>>;

export function usePaymentForm() {
  const [values, setValues] = useState<PaymentFormValues>(EMPTY_FORM);
  const [dirty, setDirty] = useState<Flags>({});
  const [touched, setTouched] = useState<Flags>({});

  const cardType: CardType | null = detectCardType(digitsOnly(values.number));
  const all = useMemo(() => validateAll(values), [values]);

  // Show an error once the field was blurred, or while typing if it's definitive.
  const errors = useMemo(() => {
    const out: Partial<Record<FieldName, string>> = {};
    (Object.keys(all) as FieldName[]).forEach((f) => {
      const e = all[f];
      if (e && (touched[f] || (dirty[f] && e.definitive))) out[f] = e.message;
    });
    return out;
  }, [all, dirty, touched]);

  const isValid = Object.values(all).every((e) => e === null);

  const setField = useCallback((field: FieldName, raw: string) => {
    setDirty((d) => ({ ...d, [field]: true }));
    setValues((v) => {
      switch (field) {
        case 'number':
          return { ...v, number: formatCardNumber(raw) };
        case 'expiry':
          return { ...v, expiry: formatExpiry(raw, v.expiry) };
        case 'cvv':
          return { ...v, cvv: digitsOnly(raw).slice(0, 4) };
        default:
          return { ...v, [field]: raw };
      }
    });
  }, []);

  const setCurrency = useCallback(
    (currency: PaymentFormValues['currency']) => setValues((v) => ({ ...v, currency })),
    [],
  );
  const blur = useCallback((f: FieldName) => setTouched((t) => ({ ...t, [f]: true })), []);
  const clear = useCallback(() => {
    setValues(EMPTY_FORM);
    setDirty({});
    setTouched({});
  }, []);

  return { values, errors, isValid, cardType, setField, setCurrency, blur, clear };
}

export type PaymentForm = ReturnType<typeof usePaymentForm>;
