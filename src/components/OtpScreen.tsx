import { useEffect, useState } from 'react';
import { usePaymentStore } from '../store/paymentStore';
import { formatMoney } from '../utils/format';
import { Icon } from './Icon';
import { OtpForm } from './OtpForm';

let sentFor = ''; // the attempt whose code was already "sent", so coming back from the bank page doesn't replay the wait

/** Step between the card form and the charge: the bank verifies it is really the cardholder. */
export function OtpScreen({ onBack }: { onBack: () => void }) {
  const payload = usePaymentStore((s) => s.current?.payload);
  const setOtpMode = usePaymentStore((s) => s.setOtpMode);
  const key = payload ? `${payload.transactionId}:${payload.attempt}` : '';
  const [ready, setReady] = useState(sentFor === key);
  const [line, setLine] = useState(0);

  // Simulated hand-off to the bank: contact it, then send the code, then reveal the field.
  useEffect(() => {
    if (ready) return;
    const t1 = setTimeout(() => setLine(1), 700);
    const t2 = setTimeout(() => { sentFor = key; setReady(true); }, 1500);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [ready, key]);

  if (!payload) return null;

  return (
    <section className="otp" aria-labelledby="otp-title">
      <h2 id="otp-title">Verify your payment</h2>
      {ready ? (
        <div className="otp-body">
        <p className="otp-lead">
          Enter the 6-digit code your bank sent to your registered mobile number to pay{' '}
          <strong>{formatMoney(payload.amount, payload.currency)}</strong>.
        </p>
        <OtpForm onCancel={onBack} cancelLabel="Back to card details" />
        <div className="or" aria-hidden="true"><span>or</span></div>
        <button type="button" className="secondary bank-link" onClick={() => setOtpMode('bank')}>
          Enter the code on your bank's website instead
          <Icon name="external" size={16} />
        </button>
        </div>
      ) : (
        <div className="otp-wait">
          <span className="spinner" aria-hidden="true" />
          <p className="otp-wait-title">{line === 0 ? 'Contacting your bank' : 'Sending your code'}</p>
          <p className="otp-lead">This takes a few seconds. Please don't close this page.</p>
        </div>
      )}
    </section>
  );
}
