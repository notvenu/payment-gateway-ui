import type { PaymentError } from '../types';

export class NetworkError extends Error {
  constructor() {
    super('network');
    this.name = 'NetworkError';
  }
}

const isAbort = (e: unknown): boolean =>
  (e instanceof DOMException && e.name === 'AbortError') ||
  (e instanceof Error && e.name === 'AbortError');

/** The only place an unknown thrown value becomes user-facing copy. */
export function toPaymentError(e: unknown): PaymentError {
  if (isAbort(e)) {
    return {
      kind: 'timeout',
      message:
        "The bank didn't respond in time. Retrying is safe — we'll reuse the same transaction, so you won't be charged twice.",
    };
  }
  if (e instanceof NetworkError || (e instanceof TypeError && /fetch|network/i.test(e.message))) {
    return {
      kind: 'network',
      message: "Couldn't reach the payment server. Check your connection and retry.",
    };
  }
  console.error(e); // raw error stays in the console, never in the UI
  return { kind: 'unknown', message: 'Something went wrong. Please try again.' };
}
