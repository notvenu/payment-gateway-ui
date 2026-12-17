import type { GatewayResponse, PaymentPayload } from '../types';
import { NetworkError } from '../utils/errors';

export const PROCESSING_MS = 2000;
export const TIMEOUT_RESPONSE_MS = 8000;

const DECLINES: { reason: string; field?: 'cvv' }[] = [
  { reason: 'Insufficient funds' },
  { reason: 'Card declined' },
  { reason: 'Do not honour' },
  { reason: 'Incorrect CVV', field: 'cvv' }, // retrying can't fix this: the CVV has to be entered again
];

type Outcome = 'success' | 'failed' | 'timeout';

/** `?outcome=success|failed|timeout` forces the result (demo / review aid). */
function forcedOutcome(): Outcome | null {
  if (typeof location === 'undefined') return null;
  const o = new URLSearchParams(location.search).get('outcome');
  return o === 'success' || o === 'failed' || o === 'timeout' ? o : null;
}

function pickOutcome(): Outcome {
  const forced = forcedOutcome();
  if (forced) return forced;
  const r = Math.random();
  return r < 0.6 ? 'success' : r < 0.85 ? 'failed' : 'timeout';
}

// Idempotency: a repeated transaction ID returns the already-settled success,
// like a real gateway honouring an idempotency key. Declines are not cached.
const settled = new Map<string, GatewayResponse>();

export function processPayment(
  payload: PaymentPayload,
  signal: AbortSignal,
): Promise<GatewayResponse> {
  return new Promise((resolve, reject) => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      reject(new NetworkError());
      return;
    }
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }

    const prior = settled.get(payload.transactionId);
    const outcome = prior ? 'success' : pickOutcome();
    const delay = outcome === 'timeout' ? TIMEOUT_RESPONSE_MS : PROCESSING_MS;

    const onAbort = () => {
      clearTimeout(timer); // no dangling timer can settle a finished request
      reject(new DOMException('Aborted', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      const { transactionId } = payload;
      if (outcome === 'failed') {
        const forced = typeof location !== 'undefined' && new URLSearchParams(location.search).get('decline') === 'cvv';
        const d = forced ? DECLINES[DECLINES.length - 1] : DECLINES[Math.floor(Math.random() * DECLINES.length)];
        resolve({ status: 'failed', transactionId, ...d });
        return;
      }
      const res: GatewayResponse = prior ?? {
        status: 'success',
        transactionId,
        gatewayRef: `GW-${transactionId.slice(0, 8).toUpperCase()}`,
      };
      settled.set(transactionId, res);
      resolve(res);
    }, delay);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}
