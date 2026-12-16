import { useLayoutEffect, useRef } from 'react';
import type { CardType } from '../types';
import { caretAfterFormat, formatCardNumber } from '../utils/card';
import { Field } from './Field';

const BRAND: Record<CardType, string> = { visa: 'Visa', mastercard: 'Mastercard', amex: 'Amex' };

interface Props {
  value: string;
  error?: string;
  cardType: CardType | null;
  onChange: (raw: string) => void;
  onBlur: () => void;
}

export function CardInput({ value, error, cardType, onChange, onBlur }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);

  // Restore the caret after React re-renders the reformatted value.
  useLayoutEffect(() => {
    if (caret.current !== null && ref.current === document.activeElement) {
      ref.current?.setSelectionRange(caret.current, caret.current);
    }
    caret.current = null;
  }, [value]);

  return (
    <Field
      name="number"
      label="Card number"
      error={error}
      hint={
        cardType && (
          <span className={`badge badge-${cardType}`} aria-label={`Card type: ${BRAND[cardType]}`}>
            {BRAND[cardType]}
          </span>
        )
      }
    >
      {(a11y) => (
        <input
          {...a11y}
          ref={ref}
          type="text"
          inputMode="numeric"
          autoComplete="cc-number"
          placeholder="4242 4242 4242 4242"
          value={value}
          onBlur={onBlur}
          onChange={(e) => {
            const el = e.target;
            const digitsBefore = el.value.slice(0, el.selectionStart ?? 0).replace(/\D/g, '').length;
            caret.current = caretAfterFormat(formatCardNumber(el.value), digitsBefore);
            onChange(el.value);
          }}
        />
      )}
    </Field>
  );
}
