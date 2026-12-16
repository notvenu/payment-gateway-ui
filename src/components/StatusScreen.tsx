import { useEffect, useState } from 'react';
import { MAX_ATTEMPTS, usePaymentStore } from '../store/paymentStore';
import { formatMoney, shortId } from '../utils/format';
import { useFocusOnChange } from '../hooks/useFocusOnChange';

interface Props {
  onEditCard: () => void; // back to the form, values kept
  onNewPayment: () => void; // back to a cleared form
}

const SLOW_AFTER_MS = 3000;

export function StatusScreen({ onEditCard, onNewPayment }: Props) {
  const status = usePaymentStore((s) => s.status);
  const current = usePaymentStore((s) => s.current);
  const retry = usePaymentStore((s) => s.retry);
  const attempt = current?.payload.attempt ?? 1;
  const headingRef = useFocusOnChange<HTMLHeadingElement>(`${status}-${attempt}`);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    setSlow(false);
    if (status !== 'processing') return;
    const t = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(t);
  }, [status, attempt]);

  if (!current || status === 'idle') return null;
  const { payload, error } = current;
  const money = formatMoney(payload.amount, payload.currency);
  const canRetry = attempt < MAX_ATTEMPTS;
  const attemptText = `Attempt ${attempt} of ${MAX_ATTEMPTS}`;

  if (status === 'processing') {
    return (
      <section className="status status-processing" aria-busy="true">
        <div className="spinner" aria-hidden="true" />
        <h2 ref={headingRef} tabIndex={-1}>Processing payment</h2>
        <p>{money}</p>
        {attempt > 1 && <p className="muted">{attemptText}</p>}
        <p className="muted">
          {slow ? "Still processing… please don't close or refresh this page." : 'This usually takes a couple of seconds.'}
        </p>
      </section>
    );
  }

  if (status === 'success') {
    return (
      <section className="status status-success">
        <div className="icon" aria-hidden="true">✓</div>
        <h2 ref={headingRef} tabIndex={-1}>Payment successful</h2>
        <p>{money} paid.</p>
        <p className="muted">Reference: <code>{payload.transactionId}</code></p>
        <button type="button" className="primary" onClick={onNewPayment}>New payment</button>
      </section>
    );
  }

  const timeout = status === 'timeout';
  return (
    <section className={`status ${timeout ? 'status-timeout' : 'status-failed'}`}>
      <div className="icon" aria-hidden="true">{timeout ? '⏱' : '✕'}</div>
      <h2 ref={headingRef} tabIndex={-1}>{timeout ? 'Payment timed out' : 'Payment failed'}</h2>
      <p>{error?.message}</p>
      <p className="muted">{attemptText} · Transaction {shortId(payload.transactionId)}</p>
      {canRetry ? (
        <div className="actions">
          <button type="button" className="primary" onClick={() => void retry()}>
            Retry ({attempt + 1} of {MAX_ATTEMPTS})
          </button>
          <button type="button" className="secondary" onClick={onEditCard}>Use a different card</button>
        </div>
      ) : (
        <>
          <p role="alert" className="final">
            We couldn't complete this payment after {MAX_ATTEMPTS} attempts. No money was taken.
            Try a different card or come back later.
          </p>
          <div className="actions">
            <button type="button" className="primary" disabled>Retry unavailable</button>
            <button type="button" className="secondary" onClick={onEditCard}>Use a different card</button>
          </div>
        </>
      )}
    </section>
  );
}
