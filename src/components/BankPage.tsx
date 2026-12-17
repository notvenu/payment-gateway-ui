import { useEffect } from 'react';
import { BANK, MERCHANT } from '../config';
import { usePaymentStore } from '../store/paymentStore';
import { formatDate, formatMoney } from '../utils/format';
import { Icon } from './Icon';
import { OtpForm } from './OtpForm';

const BRAND = { visa: 'Visa', mastercard: 'Mastercard', amex: 'Amex' } as const;

/**
 * The simulated issuing-bank page (like a 3-D Secure redirect). It is a fictional bank on a
 * reserved .example host: nothing here points at, or imitates, a real bank.
 */
export function BankPage() {
  const payload = usePaymentStore((s) => s.current?.payload);
  const setOtpMode = usePaymentStore((s) => s.setOtpMode);

  useEffect(() => {
    const previous = document.title;
    document.title = `${BANK.name}: verify payment`;
    return () => {
      document.title = previous;
    };
  }, []);

  if (!payload) return null;
  const rows: [string, string][] = [
    ['Merchant', MERCHANT.name],
    ['Amount', formatMoney(payload.amount, payload.currency)],
    ['Card', `${BRAND[payload.card.type]} •••• ${payload.card.number.slice(-4)}`],
    ['Date', formatDate(new Date().toISOString())],
  ];

  return (
    <div className="bank">
      <div className="bank-bar">
        <Icon name="lock" size={14} />
        <span className="mono">https://{BANK.host}/verify</span>
      </div>
      <main className="bank-main">
        <section className="bank-card" aria-labelledby="bank-title">
          <div className="bank-brand">
            <span className="logo-mark" aria-hidden="true">{BANK.initials}</span>
            {BANK.name}
          </div>
          <h1 id="bank-title">Verify your payment</h1>
          <dl className="slip-rows">
            {rows.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <OtpForm onCancel={() => setOtpMode('inline')} cancelLabel={`Cancel and return to ${MERCHANT.name}`} />
          <p className="bank-note">Never share your one-time code with anyone.</p>
        </section>
      </main>
    </div>
  );
}
