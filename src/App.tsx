import { useEffect, useState } from 'react';
import { CardPreview } from './components/CardPreview';
import { PaymentForm } from './components/PaymentForm';
import { StatusScreen } from './components/StatusScreen';
import { TransactionDetail } from './components/TransactionDetail';
import { TransactionHistory } from './components/TransactionHistory';
import { usePaymentForm } from './hooks/usePaymentForm';
import { usePaymentStore } from './store/paymentStore';
import type { FieldName, PaymentStatus } from './types';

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
  return (
    <main className="app">
      <h1>Checkout</h1>
      <div className="grid">
        <CardPreview
          number={form.values.number}
          name={form.values.name}
          expiry={form.values.expiry}
          cardType={form.cardType}
        />
        <div className="panel">
          <div hidden={!idle}>
            <PaymentForm form={form} />
          </div>
          {!idle && <StatusScreen onEditCard={editCard} onNewPayment={newPayment} />}
        </div>
      </div>
      <TransactionHistory />
      <TransactionDetail />
      <div className="sr-only" role="status" aria-live="polite">{ANNOUNCE[status]}</div>
    </main>
  );
}
