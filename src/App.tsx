import { useEffect, useState } from 'react';
import { CardPreview } from './components/CardPreview';
import { Icon } from './components/Icon';
import { PaymentForm } from './components/PaymentForm';
import { StatusScreen } from './components/StatusScreen';
import { TransactionDetail } from './components/TransactionDetail';
import { TransactionHistory } from './components/TransactionHistory';
import { usePaymentForm } from './hooks/usePaymentForm';
import { usePaymentStore } from './store/paymentStore';
import type { FieldName, PaymentStatus } from './types';
import { formatMoney } from './utils/format';

const ANNOUNCE: Record<PaymentStatus, string> = {
  idle: '',
  processing: 'Processing payment',
  success: 'Payment successful',
  failed: 'Payment failed',
  timeout: 'Payment timed out',
};

export default function App() {
  const form = usePaymentForm();
  const status = usePaymentStore((s) => s.status);
  const reset = usePaymentStore((s) => s.reset);
  const [pendingFocus, setPendingFocus] = useState<FieldName | null>(null);

  // After returning to the form, put focus where the user needs to continue.
  useEffect(() => {
    if (status === 'idle' && pendingFocus) {
      document.getElementById(`field-${pendingFocus}`)?.focus();
      setPendingFocus(null);
    }
  }, [status, pendingFocus]);

  const editCard = () => {
    reset();
    setPendingFocus('number');
  };
  const newPayment = () => {
    reset();
    form.clear();
    setPendingFocus('name');
  };

  const idle = status === 'idle';
  const due = Number(form.values.amount);
  const amountDue = formatMoney(Number.isFinite(due) ? due : 0, form.values.currency);

  return (
    <>
      <header className="topbar">
        <div className="topbar-in">
          <span className="logo">
            <span className="logo-mark" aria-hidden="true"><Icon name="card" size={16} /></span>
            Payments
          </span>
          <span className="secure">
            <Icon name="lock" size={14} />
            Secure payment
          </span>
        </div>
      </header>

      <main className="app">
        <section className="checkout" aria-label="Payment">
          <aside className="summary">
            <p className="summary-label">Amount due</p>
            <p className="summary-amount" aria-live="off">{amountDue}</p>
            <CardPreview
              number={form.values.number}
              name={form.values.name}
              expiry={form.values.expiry}
              cardType={form.cardType}
            />
            <p className="accepted">We accept <span className="tag">Visa</span> <span className="tag">Mastercard</span> <span className="tag">Amex</span></p>
          </aside>
          <div className="pane">
            <div hidden={!idle}>
              <PaymentForm form={form} />
            </div>
            {!idle && <StatusScreen onEditCard={editCard} onNewPayment={newPayment} />}
          </div>
        </section>

        <TransactionHistory />
      </main>
      <TransactionDetail />
      <div className="sr-only" role="status" aria-live="polite">{ANNOUNCE[status]}</div>
    </>
  );
}
