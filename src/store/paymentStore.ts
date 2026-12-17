import { flushSync } from 'react-dom';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { BANK } from '../config';
import { processPayment } from '../services/mockGateway';
import type {
  PaymentError,
  PaymentFormValues,
  PaymentPayload,
  PaymentStatus,
  Transaction,
} from '../types';
import { detectCardType, digitsOnly } from '../utils/card';
import { toPaymentError } from '../utils/errors';

export const MAX_ATTEMPTS = 3;
export const MAX_OTP_ATTEMPTS = 3;
export const CLIENT_TIMEOUT_MS = 6000;
const HISTORY_LIMIT = 50;

/** Cross-fade between steps so panes never cut; skipped without browser support or under reduced motion. */
function swap(fn: () => void) {
  if (typeof document === 'undefined' || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    fn();
    return;
  }
  document.startViewTransition(() => flushSync(fn));
}

export type OtpMode = 'inline' | 'bank';

interface Current {
  payload: PaymentPayload;
  error?: PaymentError;
  otpWrong?: number; // wrong codes entered so far in this attempt
  result?: { gatewayRef: string; paidAt: string };
}

interface PaymentState {
  status: PaymentStatus;
  current: Current | null; // memory only: holds PAN/CVV
  history: Transaction[];
  selectedId: string | null;
  historyOpen: boolean;
  carry: { transactionId: string; attempt: number; note: string; key: string } | null; // CVV re-entry: the next submit continues this payment if amount, currency and card are unchanged
  otpMode: OtpMode; // where the code is entered: this page or the (simulated) bank page
  submit: (form: PaymentFormValues) => void;
  verifyOtp: (code: string) => Promise<boolean>;
  retry: () => Promise<void>;
  fixCvv: () => void;
  reset: () => void;
  select: (id: string | null) => void;
  setHistoryOpen: (open: boolean) => void;
  setOtpMode: (mode: OtpMode) => void;
}

// Not serialisable and shouldn't trigger renders, so it lives outside the store.
let controller: AbortController | null = null;

function buildPayload(f: PaymentFormValues): PaymentPayload {
  const digits = digitsOnly(f.number);
  return {
    transactionId: crypto.randomUUID(), // once per payment; reused by every retry
    attempt: 1,
    amount: Number(f.amount),
    currency: f.currency,
    card: {
      number: digits,
      name: f.name.trim(),
      expiry: f.expiry,
      cvv: f.cvv,
      type: detectCardType(digits) ?? 'visa',
    },
  };
}

const payloadKey = (p: PaymentPayload) => `${p.amount}|${p.currency}|${p.card.number}`;

const upsert = (history: Transaction[], tx: Transaction): Transaction[] => {
  const i = history.findIndex((t) => t.id === tx.id);
  if (i === -1) return [tx, ...history].slice(0, HISTORY_LIMIT);
  const next = history.slice();
  next[i] = tx;
  return next;
};

export const usePaymentStore = create<PaymentState>()(
  persist(
    (set, get) => {
      const record = (
        p: PaymentPayload,
        status: Transaction['status'],
        failureReason?: string,
        gatewayRef?: string,
      ) => {
        const now = new Date().toISOString();
        const prev = get().history.find((t) => t.id === p.transactionId);
        const tx: Transaction = {
          id: p.transactionId,
          amount: p.amount,
          currency: p.currency,
          status,
          cardType: p.card.type,
          last4: p.card.number.slice(-4),
          cardholderName: p.card.name,
          attempts: p.attempt,
          failureReason,
          gatewayRef: gatewayRef ?? prev?.gatewayRef,
          createdAt: prev?.createdAt ?? now,
          updatedAt: now,
        };
        set((s) => ({ history: upsert(s.history, tx) }));
      };

      const run = async (payload: PaymentPayload) => {
        if (get().status === 'processing') return; // double-submit guard
        swap(() => set({ status: 'processing', current: { payload }, otpMode: 'inline' }));
        record(payload, 'processing');

        const ctrl = new AbortController();
        controller = ctrl;
        const timer = setTimeout(() => ctrl.abort(), CLIENT_TIMEOUT_MS);
        const isCurrent = () =>
          controller === ctrl && get().current?.payload.attempt === payload.attempt;

        try {
          const res = await processPayment(payload, ctrl.signal);
          if (!isCurrent()) return;
          if (res.status === 'success') {
            const paidAt = new Date().toISOString();
            // Settled: keep only what the receipt shows (brand, last 4), drop the full number and CVV from memory.
            const card = { ...payload.card, number: payload.card.number.slice(-4), cvv: '' };
            swap(() => set({ status: 'success', current: { payload: { ...payload, card }, result: { gatewayRef: res.gatewayRef, paidAt } } }));
            record(payload, 'success', undefined, res.gatewayRef);
          } else {
            const error: PaymentError = res.field
              ? { kind: 'cvv', message: `Payment declined: ${res.reason}. Enter the security code from your card again. No money was taken.` }
              : { kind: 'declined', message: `Payment declined: ${res.reason}` };
            swap(() => set({ status: 'failed', current: { payload, error } }));
            record(payload, 'failed', res.reason);
          }
        } catch (e) {
          if (!isCurrent()) return;
          const error = toPaymentError(e);
          const status = error.kind === 'timeout' ? 'timeout' : 'failed';
          swap(() => set({ status, current: { payload, error } }));
          record(payload, status, error.message);
        } finally {
          clearTimeout(timer);
        }
      };

      return {
        status: 'idle',
        current: null,
        history: [],
        selectedId: null,
        historyOpen: false,
        otpMode: 'inline',
        carry: null,
        // Card details are valid: the bank verifies with a one-time code before the charge is attempted.
        submit: (form) => {
          if (get().status !== 'idle') return; // double-submit guard
          const { carry } = get();
          const payload = buildPayload(form);
          // Changing the amount or the card makes it a different payment: it gets its own transaction id.
          if (carry && carry.key === payloadKey(payload)) Object.assign(payload, { transactionId: carry.transactionId, attempt: carry.attempt });
          swap(() => set({ status: 'otp', current: { payload, otpWrong: 0 }, otpMode: 'inline', carry: null }));
        },
        verifyOtp: async (code) => {
          const { status, current } = get();
          if (status !== 'otp' || !current) return false;
          if (code === BANK.otp) {
            await run(current.payload);
            return true;
          }
          const wrong = (current.otpWrong ?? 0) + 1;
          if (wrong >= MAX_OTP_ATTEMPTS) {
            const error: PaymentError = {
              kind: 'otp',
              message: 'Too many incorrect codes. The payment was not completed and no money was taken.',
            };
            swap(() => set({ status: 'failed', current: { payload: current.payload, error, otpWrong: wrong }, otpMode: 'inline' }));
            record(current.payload, 'failed', 'Verification failed');
          } else {
            set({ current: { ...current, otpWrong: wrong } });
          }
          return false;
        },
        retry: async () => {
          const { status, current } = get();
          if (status !== 'failed' && status !== 'timeout') return;
          if (!current || current.payload.attempt >= MAX_ATTEMPTS) return;
          const payload = { ...current.payload, attempt: current.payload.attempt + 1 };
          if (current.error?.kind === 'cvv') return; // a retry can't fix a wrong CVV: use fixCvv
          // Every attempt is verified again with a fresh code, on the same transaction id.
          swap(() => set({ status: 'otp', current: { payload, otpWrong: 0 }, otpMode: 'inline' }));
        },
        fixCvv: () => {
          const { status, current } = get();
          if (status !== 'failed' || current?.error?.kind !== 'cvv' || current.payload.attempt >= MAX_ATTEMPTS) return;
          const attempt = current.payload.attempt + 1;
          const note = `Enter your CVV again to retry this payment. Attempt ${attempt} of ${MAX_ATTEMPTS}.`;
          swap(() => set({ status: 'idle', current: null, otpMode: 'inline', carry: { transactionId: current.payload.transactionId, attempt, note, key: payloadKey(current.payload) } }));
        },
        reset: () => {
          controller = null;
          swap(() => set({ status: 'idle', current: null, otpMode: 'inline', carry: null }));
        },
        select: (selectedId) => set({ selectedId }),
        setHistoryOpen: (historyOpen) => set({ historyOpen }),
        setOtpMode: (otpMode) => set({ otpMode }),
      };
    },
    {
      name: 'payment-history-v1',
      partialize: (s) => ({ history: s.history }),
      // A refresh mid-payment must not leave a row spinning forever.
      merge: (persisted, current) => {
        const raw = (persisted as { history?: Transaction[] } | undefined)?.history;
        const history = Array.isArray(raw)
          ? raw.map((t) =>
              t.status === 'processing'
                ? { ...t, status: 'failed' as const, failureReason: 'Interrupted — status unknown' }
                : t,
            )
          : [];
        return { ...current, history };
      },
    },
  ),
);
