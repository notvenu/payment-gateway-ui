import { useEffect, useState } from 'react';
import { useFocusOnChange } from '../hooks/useFocusOnChange';
import { MAX_ATTEMPTS, usePaymentStore } from '../store/paymentStore';
import { formatMoney } from '../utils/format';
import { Icon, type IconName } from './Icon';
import { SuccessScreen } from './SuccessScreen';

interface Props {
  onEditCard: () => void; // back to the form, values kept
  onFixCvv: () => void; // back to the form with the CVV cleared
  onNewPayment: () => void; // back to a cleared form
}

const SLOW_AFTER_MS = 3000;

export function StatusScreen({ onEditCard, onFixCvv, onNewPayment }: Props) {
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

  if (!current || status === 'idle' || status === 'otp') return null; // the OTP step has its own screen
  const { payload, error } = current;
  const money = formatMoney(payload.amount, payload.currency);
  const attemptText = `Attempt ${attempt} of ${MAX_ATTEMPTS}`;

  if (status === 'processing') {
    return (
      <section className="status status-processing" aria-busy="true">
        <div className="spinner" aria-hidden="true" />
        <h2 ref={headingRef} tabIndex={-1}>Processing payment</h2>
        <p className="figure">{money}</p>
        {attempt > 1 && <p className="muted">{attemptText}</p>}
        <p className="muted">
          {slow ? "Still processing. Please don't close or refresh this page" : 'This usually takes a couple of seconds'}
        </p>
      </section>
    );
  }

  if (status === 'success') return <SuccessScreen headingRef={headingRef} onNewPayment={onNewPayment} />;

  const ICON: Record<'failed' | 'timeout', IconName> = { failed: 'x', timeout: 'clock' };
  const TITLE = { failed: 'Payment failed', timeout: 'Payment timed out' };
  const canRetry = attempt < MAX_ATTEMPTS;

  return (
    <section className={`status status-${status}`}>
      <div className="slip">
        <div className="slip-head">
          <span className="status-mark"><Icon name={ICON[status]} size={20} /></span>
          <h2 ref={headingRef} tabIndex={-1}>{TITLE[status]}</h2>
          <p className="figure">{money}</p>
          <p className="slip-note">{error?.message}</p>
        </div>
        <div className="tear" aria-hidden="true" />
        <dl className="slip-rows">
          <div>
            <dt>Transaction</dt>
            <dd className="mono" title={payload.transactionId}>{payload.transactionId}</dd>
          </div>
          <div>
            <dt>Attempt</dt>
            <dd className="mono">{attempt} of {MAX_ATTEMPTS}</dd>
          </div>
        </dl>
      </div>

      {canRetry ? (
        <div className="actions">
          {error?.kind === 'cvv' ? (
            <button type="button" className="primary" onClick={onFixCvv}>Re-enter CVV</button>
          ) : (
            <button type="button" className="primary" onClick={() => void retry()}>Retry payment</button>
          )}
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
