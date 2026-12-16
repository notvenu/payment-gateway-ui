import { create } from 'zustand';
import { persist } from 'zustand/middleware';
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
export const CLIENT_TIMEOUT_MS = 6000;
const HISTORY_LIMIT = 50;

interface PaymentState {
  status: PaymentStatus;
  current: { payload: PaymentPayload; error?: PaymentError } | null; // memory only: holds PAN/CVV
  history: Transaction[];
  selectedId: string | null;
  historyOpen: boolean;
  submit: (form: PaymentFormValues) => Promise<void>;
  retry: () => Promise<void>;
  reset: () => void;
  select: (id: string | null) => void;
  setHistoryOpen: (open: boolean) => void;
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
          createdAt: prev?.createdAt ?? now,
          updatedAt: now,
        };
        set((s) => ({ history: upsert(s.history, tx) }));
      };

      const run = async (payload: PaymentPayload) => {
        if (get().status === 'processing') return; // double-submit guard
        set({ status: 'processing', current: { payload } });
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
            set({ status: 'success' });
            record(payload, 'success');
          } else {
            const error: PaymentError = {
              kind: 'declined',
              message: `Payment declined: ${res.reason}`,
            };
            set({ status: 'failed', current: { payload, error } });
            record(payload, 'failed', res.reason);
          }
        } catch (e) {
          if (!isCurrent()) return;
          const error = toPaymentError(e);
          const status = error.kind === 'timeout' ? 'timeout' : 'failed';
          set({ status, current: { payload, error } });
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
        submit: (form) => run(buildPayload(form)),
        retry: async () => {
          const { status, current } = get();
          if (status !== 'failed' && status !== 'timeout') return;
          if (!current || current.payload.attempt >= MAX_ATTEMPTS) return;
          await run({ ...current.payload, attempt: current.payload.attempt + 1 });
        },
        reset: () => {
          controller = null;
          set({ status: 'idle', current: null });
        },
        select: (selectedId) => set({ selectedId }),
        setHistoryOpen: (historyOpen) => set({ historyOpen }),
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
