import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BANK } from '../config';
import { useCooldown } from '../hooks/useCooldown';
import { MAX_OTP_ATTEMPTS, usePaymentStore } from '../store/paymentStore';
import { digitsOnly } from '../utils/card';
import { Field } from './Field';

const OTP_LENGTH = 6;
const RESEND_SECONDS = 30;
const VERIFY_MS = 900;

interface Props {
  onCancel: () => void;
  cancelLabel: string;
}

/** One-time-code entry, shared by the in-page step and the simulated bank page. */
export function OtpForm({ onCancel, cancelLabel }: Props) {
  const verifyOtp = usePaymentStore((s) => s.verifyOtp);
  const wrong = usePaymentStore((s) => s.current?.otpWrong ?? 0);
  const [code, setCode] = useState('');
  const [rejected, setRejected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resent, setResent] = useState(false);
  const [left, restart] = useCooldown(RESEND_SECONDS);
  const inputRef = useRef<HTMLInputElement>(null);

  // The user just moved here from another step: keep their place in the code field.
  useEffect(() => inputRef.current?.focus(), []);

  const attemptsLeft = MAX_OTP_ATTEMPTS - wrong;
  const error = rejected
    ? `Incorrect code. ${attemptsLeft} ${attemptsLeft === 1 ? 'attempt' : 'attempts'} left`
    : undefined;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (code.length !== OTP_LENGTH || busy) return;
    setBusy(true);
    await new Promise((r) => setTimeout(r, VERIFY_MS)); // the bank checking the code
    const ok = await verifyOtp(code);
    if (!ok) {
      setBusy(false);
      setRejected(true);
      setCode('');
      inputRef.current?.focus();
    }
  };

  return (
    <form onSubmit={onSubmit} noValidate>
      <Field name="otp" label="One-time code" error={error}>
        {(a11y) => (
          <input
            {...a11y}
            ref={inputRef}
            className="otp-input"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={OTP_LENGTH}
            placeholder="••••••"
            value={code}
            disabled={busy}
            onChange={(e) => {
              setCode(digitsOnly(e.target.value).slice(0, OTP_LENGTH));
              setRejected(false);
            }}
          />
        )}
      </Field>

      <div className="otp-meta">
        <button
          type="button"
          className="link"
          disabled={left > 0}
          onClick={() => {
            restart();
            setResent(true);
          }}
        >
          {left > 0 ? `Resend code in ${left}s` : 'Resend code'}
        </button>
        <span className="muted" role="status">{resent && left > 0 ? 'New code sent' : ''}</span>
        <span className="sr-only" role="status">{busy ? 'Verifying code' : ''}</span>
      </div>

      <button type="submit" className="primary" disabled={code.length !== OTP_LENGTH || busy}>
        {busy ? (<><span className="spinner sm" aria-hidden="true" />Verifying code</>) : 'Verify and pay'}
      </button>
      <button type="button" className="secondary otp-cancel" disabled={busy} onClick={onCancel}>
        {cancelLabel}
      </button>
      <p className="hint">
        Simulation: the correct code is <span className="mono">{BANK.otp}</span>
      </p>
    </form>
  );
}
