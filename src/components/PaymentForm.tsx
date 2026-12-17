import type { FormEvent } from 'react';
import type { PaymentForm as Form } from '../hooks/usePaymentForm';
import { usePaymentStore } from '../store/paymentStore';
import type { Currency } from '../types';
import { cvvLength } from '../utils/card';
import { formatMoney } from '../utils/format';
import { CardInput } from './CardInput';
import { Field } from './Field';
import { Icon } from './Icon';

export function PaymentForm({ form }: { form: Form }) {
  const { values, errors, isValid, cardType, setField, setCurrency, blur } = form;
  const processing = usePaymentStore((s) => s.status === 'processing');
  const submit = usePaymentStore((s) => s.submit);
  const note = usePaymentStore((s) => s.carry?.note);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isValid && !processing) void submit(values);
  };
  const amountNum = Number(values.amount);
  const label =
    isValid && amountNum > 0 ? `Pay ${formatMoney(amountNum, values.currency)}` : 'Pay';

  return (
    <form onSubmit={onSubmit} noValidate aria-labelledby="form-title">
      <h2 id="form-title">Pay by card</h2>
      {note && <p className="form-note" role="status">{note}</p>}
      <fieldset disabled={processing}>
        <Field name="name" label="Cardholder name" error={errors.name}>
          {(a11y) => (
            <input
              {...a11y}
              type="text"
              autoComplete="cc-name"
              placeholder="Name on card"
              value={values.name}
              onChange={(e) => setField('name', e.target.value)}
              onBlur={() => blur('name')}
            />
          )}
        </Field>

        <CardInput
          value={values.number}
          error={errors.number}
          cardType={cardType}
          onChange={(v) => setField('number', v)}
          onBlur={() => blur('number')}
        />

        <div className="row">
          <Field name="expiry" label="Expiry (MM/YY)" error={errors.expiry}>
            {(a11y) => (
              <input
                {...a11y}
                type="text"
                inputMode="numeric"
                autoComplete="cc-exp"
                placeholder="MM/YY"
                maxLength={5}
                value={values.expiry}
                onChange={(e) => setField('expiry', e.target.value)}
                onBlur={() => blur('expiry')}
              />
            )}
          </Field>
          <Field name="cvv" label="CVV" error={errors.cvv}>
            {(a11y) => (
              <input
                {...a11y}
                type="password"
                inputMode="numeric"
                autoComplete="cc-csc"
                placeholder={cvvLength(cardType) === 4 ? '1234' : '123'}
                maxLength={cvvLength(cardType)}
                value={values.cvv}
                onChange={(e) => setField('cvv', e.target.value)}
                onBlur={() => blur('cvv')}
              />
            )}
          </Field>
        </div>

        <div className="row row-amount">
          <Field name="amount" label="Amount" error={errors.amount}>
            {(a11y) => (
              <input
                {...a11y}
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={values.amount}
                onChange={(e) => setField('amount', e.target.value)}
                onBlur={() => blur('amount')}
              />
            )}
          </Field>
          <Field name="currency" label="Currency">
            {(a11y) => (
              <select
                {...a11y}
                value={values.currency}
                onChange={(e) => setCurrency(e.target.value as Currency)}
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
              </select>
            )}
          </Field>
        </div>

        <button type="submit" className="primary" disabled={!isValid || processing}>
          {label}
        </button>
        <p className="secure-note">
          <Icon name="lock" size={14} />
          <span>Card details are used for this payment only and are never stored</span>
        </p>
      </fieldset>
    </form>
  );
}
