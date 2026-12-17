import { useCallback, useEffect, useState } from 'react';
import { AmountFigure } from './components/AmountFigure';
import { CardPreview } from './components/CardPreview';
import { BankPage } from './components/BankPage';
import { Intro, shouldPlayIntro } from './components/Intro';
import { OtpScreen } from './components/OtpScreen';
import { HistoryDrawer } from './components/HistoryDrawer';
import { Icon } from './components/Icon';
import { PaymentForm } from './components/PaymentForm';
import { StatusScreen } from './components/StatusScreen';
import { TransactionDetail } from './components/TransactionDetail';
import { MERCHANT } from './config';
import { useCardTilt } from './hooks/useCardTilt';
import { usePaymentForm } from './hooks/usePaymentForm';
import { usePaymentStore } from './store/paymentStore';
import type { FieldName, PaymentStatus } from './types';
import { formatMoney } from './utils/format';

const ANNOUNCE: Record<PaymentStatus, string> = {
  idle: '',
  otp: 'Contacting your bank',
  processing: 'Processing payment',
  success: 'Payment successful',
  failed: 'Payment failed',
  timeout: 'Payment timed out',
};

export default function App() {
  const form = usePaymentForm();
  const status = usePaymentStore((s) => s.status);
  const reset = usePaymentStore((s) => s.reset);
  const fixCvv = usePaymentStore((s) => s.fixCvv);
  const otpMode = usePaymentStore((s) => s.otpMode);
  const count = usePaymentStore((s) => s.history.length);
  const setHistoryOpen = usePaymentStore((s) => s.setHistoryOpen);
  const tiltRef = useCardTilt<HTMLElement>();
  const [intro, setIntro] = useState(shouldPlayIntro);
  const endIntro = useCallback(() => setIntro(false), []);
  const [pendingFocus, setPendingFocus] = useState<FieldName | null>(null);

  // After returning to the form, put focus where the user needs to continue.
  useEffect(() => {
    if (status === 'idle' && pendingFocus) {
      document.getElementById(`field-${pendingFocus}`)?.focus();
      setPendingFocus(null);
    }
  }, [status, pendingFocus]);

  // Once paid, the card details have done their job: clear them from the form too.
  const { clear: clearForm } = form;
  useEffect(() => {
    if (status === 'success') clearForm();
  }, [status, clearForm]);

  const editCard = () => {
    reset();
    setPendingFocus('number');
  };
  const fixCvvAndFocus = () => {
    fixCvv();
    form.setField('cvv', '');
    setPendingFocus('cvv');
  };
  const newPayment = () => {
    reset();
    form.clear();
    setPendingFocus('name');
  };

  const idle = status === 'idle';
  const due = Number(form.values.amount);
  const amountDue = formatMoney(Number.isFinite(due) ? due : 0, form.values.currency);

  // The code is being entered on the (simulated) bank's own page, which replaces the whole screen.
  if (status === 'otp' && otpMode === 'bank') return <BankPage />;

  return (
    <>
      {intro && <Intro onDone={endIntro} />}
      <div className={intro ? 'booting' : undefined} inert={intro}>
      <a className="skip" href="#field-name">Skip to payment form</a>
      <header className="topbar">
        <div className="topbar-in">
          <span className="logo">
            <span className="logo-mark" aria-hidden="true">{MERCHANT.initials}</span>
            {MERCHANT.name}
          </span>
          <div className="topbar-actions">
            <span className="secure">
              <Icon name="lock" size={14} />
              <span className="secure-text">Cards are never stored</span>
            </span>
            <button type="button" className="ghost" onClick={() => setHistoryOpen(true)}>
              <Icon name="history" size={16} />
              History
              {count > 0 && <span className="count">{count}</span>}
            </button>
          </div>
        </div>
      </header>

      <main className="app">
        <section className={status === 'success' ? 'checkout done' : 'checkout'} aria-label="Payment">
          {status !== 'success' && (
          <aside className="summary" ref={tiltRef}>
            <h1 className="summary-label">Pay {MERCHANT.name}</h1>
            <AmountFigure text={amountDue} />
            <dl className="invoice">
              <div><dt>Invoice</dt><dd>{MERCHANT.invoice}</dd></div>
              <div><dt>For</dt><dd>{MERCHANT.description}</dd></div>
              <div><dt>Due</dt><dd>{MERCHANT.due}</dd></div>
            </dl>
            <CardPreview
              number={form.values.number}
              name={form.values.name}
              expiry={form.values.expiry}
              cardType={form.cardType}
              reading={status === 'processing'}
            />
            <p className="accepted">
              We accept <span className="tag">Visa</span> <span className="tag">Mastercard</span>{' '}
              <span className="tag">Amex</span>
            </p>
          </aside>
          )}
          <div className="pane">
            <div hidden={!idle}>
              <PaymentForm form={form} />
            </div>
            {status === 'otp' && <OtpScreen onBack={editCard} />}
            {!idle && status !== 'otp' && <StatusScreen onEditCard={editCard} onFixCvv={fixCvvAndFocus} onNewPayment={newPayment} />}
          </div>
        </section>
      </main>
      </div>
      <HistoryDrawer />
      <TransactionDetail />
      <div className="sr-only" role="status" aria-live="polite">{ANNOUNCE[status]}</div>
    </>
  );
}
