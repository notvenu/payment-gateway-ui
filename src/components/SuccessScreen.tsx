import { useState, type RefObject } from 'react';
import { MERCHANT } from '../config';
import { usePaymentStore } from '../store/paymentStore';
import { formatDate, formatMoney } from '../utils/format';

const BRAND = { visa: 'Visa', mastercard: 'Mastercard', amex: 'Amex' } as const;

interface Props {
  headingRef: RefObject<HTMLHeadingElement | null>;
  onNewPayment: () => void;
}

/** A proper receipt: who was paid, for what, with which card, when, and the references to quote. */
export function SuccessScreen({ headingRef, onNewPayment }: Props) {
  const current = usePaymentStore((s) => s.current);
  const [copied, setCopied] = useState(false);
  if (!current?.result) return null;
  const { payload, result } = current;

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(payload.transactionId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the ID is on screen to copy by hand */
    }
  };

  const total = formatMoney(payload.amount, payload.currency);
  const rows: [string, string][] = [
    ['Date', formatDate(result.paidAt)],
    ['Invoice', MERCHANT.invoice],
    ['Paid with', `${BRAND[payload.card.type]} •••• ${payload.card.number.slice(-4)}`],
    ['Status', 'Paid'],
  ];
  const ids: [string, string][] = [
    ['Transaction ID', payload.transactionId],
    ['Reference', result.gatewayRef],
  ];

  return (
    <section className="status status-success">
      <span className="status-mark success-mark">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path className="check-draw" d="M20 6 9 17l-5-5" />
        </svg>
      </span>
      <h2 ref={headingRef} tabIndex={-1}>Payment successful</h2>
      <p className="slip-note">A copy of this receipt is kept in your history</p>

      <div className="receipt-wrap print-area">
        <article className="receipt" aria-label="Payment receipt">
          <header>
            <p className="receipt-merchant">{MERCHANT.name}</p>
            <p>Payment receipt</p>
          </header>
          <hr />
          <dl>
            {rows.map(([k, v]) => (
              <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
          <hr />
          <dl>
            <div><dt>{MERCHANT.description}</dt><dd>{total}</dd></div>
          </dl>
          <hr className="solid" />
          <dl className="receipt-total">
            <div><dt>Total paid</dt><dd>{total}</dd></div>
          </dl>
          <hr />
          <dl className="receipt-ids">
            {ids.map(([k, v]) => (
              <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
          <div className="barcode" aria-hidden="true" />
          <p className="receipt-thanks">Thank you for your payment</p>
        </article>
      </div>

      <div className="actions">
        <div className="actions-row">
          <button type="button" className="secondary" onClick={() => window.print()}>Print receipt</button>
          <button type="button" className="secondary" onClick={copyId}>{copied ? 'Copied' : 'Copy ID'}</button>
        </div>
        <button type="button" className="primary" onClick={onNewPayment}>Back to home</button>
      </div>
      <span className="sr-only" role="status">{copied ? 'Transaction ID copied' : ''}</span>
    </section>
  );
}
