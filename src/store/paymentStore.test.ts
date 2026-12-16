import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GatewayResponse, PaymentFormValues } from '../types';

vi.mock('../services/mockGateway', () => ({ processPayment: vi.fn() }));
import { processPayment } from '../services/mockGateway';
import { CLIENT_TIMEOUT_MS, MAX_ATTEMPTS, usePaymentStore } from './paymentStore';

const mocked = vi.mocked(processPayment);
const form: PaymentFormValues = {
  name: 'Asha Rao',
  number: '4242 4242 4242 4242',
  expiry: '12/30',
  cvv: '123',
  amount: '100',
  currency: 'INR',
};
const declined = (transactionId: string): GatewayResponse => ({
  status: 'failed',
  transactionId,
  reason: 'Insufficient funds',
});

beforeEach(() => {
  usePaymentStore.setState({ status: 'idle', current: null, history: [], selectedId: null });
  mocked.mockReset();
});
afterEach(() => vi.useRealTimers());

describe('payment store', () => {
  it('retries reuse the txn id, never duplicate history, and stop at 3 attempts', async () => {
    mocked.mockImplementation(async (p) => declined(p.transactionId));
    const s = usePaymentStore;
    await s.getState().submit(form);
    const id = s.getState().current!.payload.transactionId;
    await s.getState().retry();
    await s.getState().retry();
    expect(s.getState().current!.payload.attempt).toBe(MAX_ATTEMPTS);
    await s.getState().retry(); // blocked
    expect(mocked).toHaveBeenCalledTimes(3);
    expect(mocked.mock.calls.every(([p]) => p.transactionId === id)).toBe(true);
    expect(s.getState().history).toHaveLength(1);
    expect(s.getState().history[0].attempts).toBe(3);
    expect(s.getState().history[0]).not.toHaveProperty('cvv');
  });

  it('ignores a second submit while processing', async () => {
    mocked.mockImplementation(() => new Promise(() => {}));
    const s = usePaymentStore;
    void s.getState().submit(form);
    void s.getState().submit(form);
    expect(mocked).toHaveBeenCalledTimes(1);
  });

  it('aborts at 6s and ends in timeout', async () => {
    vi.useFakeTimers();
    mocked.mockImplementation(
      (_p, signal) =>
        new Promise((_res, rej) =>
          signal.addEventListener('abort', () => rej(new DOMException('x', 'AbortError'))),
        ),
    );
    const s = usePaymentStore;
    const p = s.getState().submit(form);
    await vi.advanceTimersByTimeAsync(CLIENT_TIMEOUT_MS);
    await p;
    expect(s.getState().status).toBe('timeout');
    expect(s.getState().history[0].status).toBe('timeout');
  });

  it('records success', async () => {
    mocked.mockImplementation(async (p) => ({
      status: 'success',
      transactionId: p.transactionId,
      gatewayRef: 'GW',
    }));
    await usePaymentStore.getState().submit(form);
    expect(usePaymentStore.getState().status).toBe('success');
    expect(usePaymentStore.getState().history[0].last4).toBe('4242');
  });
});
