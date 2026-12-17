import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BANK } from '../config';
import type { GatewayResponse, PaymentFormValues } from '../types';

vi.mock('../services/mockGateway', () => ({ processPayment: vi.fn() }));
import { processPayment } from '../services/mockGateway';
import { CLIENT_TIMEOUT_MS, MAX_ATTEMPTS, MAX_OTP_ATTEMPTS, usePaymentStore } from './paymentStore';

const mocked = vi.mocked(processPayment);
const s = usePaymentStore;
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
/** Submit the card, then enter the correct one-time code. Resolves when the payment settles. */
const pay = async () => {
  s.getState().submit(form);
  return s.getState().verifyOtp(BANK.otp);
};

beforeEach(() => {
  s.setState({ status: 'idle', current: null, history: [], selectedId: null, otpMode: 'inline', carry: null });
  mocked.mockReset();
});
afterEach(() => vi.useRealTimers());

describe('payment store', () => {
  it('retries reuse the txn id, never duplicate history, and stop at 3 attempts', async () => {
    mocked.mockImplementation(async (p) => declined(p.transactionId));
    await pay();
    const id = s.getState().current!.payload.transactionId;
    for (let i = 2; i <= MAX_ATTEMPTS; i++) {
      await s.getState().retry();
      expect(s.getState().status).toBe('otp'); // every retry is verified again
      await s.getState().verifyOtp(BANK.otp);
    }
    expect(s.getState().current!.payload.attempt).toBe(MAX_ATTEMPTS);
    await s.getState().retry(); // blocked
    expect(mocked).toHaveBeenCalledTimes(3);
    expect(mocked.mock.calls.every(([p]) => p.transactionId === id)).toBe(true);
    expect(s.getState().history).toHaveLength(1);
    expect(s.getState().history[0].attempts).toBe(3);
    expect(s.getState().history[0]).not.toHaveProperty('cvv');
  });

  it('retry does not charge until a new code is entered', async () => {
    mocked.mockImplementation(async (p) => declined(p.transactionId));
    await pay();
    await s.getState().retry();
    expect(s.getState().status).toBe('otp');
    expect(mocked).toHaveBeenCalledTimes(1);
  });

  it('a wrong CVV is re-entered, not retried, and continues the same transaction', async () => {
    mocked.mockImplementationOnce(async (p) => ({ status: 'failed', transactionId: p.transactionId, reason: 'Incorrect CVV', field: 'cvv' }));
    mocked.mockImplementation(async (p) => ({ status: 'success', transactionId: p.transactionId, gatewayRef: 'GW' }));
    await pay();
    const id = s.getState().current!.payload.transactionId;
    expect(s.getState().current!.error!.kind).toBe('cvv');
    await s.getState().retry(); // no-op for a CVV decline
    expect(s.getState().status).toBe('failed');
    s.getState().fixCvv();
    expect(s.getState().status).toBe('idle');
    expect(s.getState().carry!.attempt).toBe(2);
    await pay(); // the form is submitted again with the corrected CVV
    expect(s.getState().current!.payload.transactionId).toBe(id);
    expect(s.getState().current!.payload.attempt).toBe(2);
    expect(s.getState().status).toBe('success');
    expect(s.getState().history).toHaveLength(1);
  });

  it('changing the amount after a CVV decline starts a new transaction', async () => {
    mocked.mockImplementationOnce(async (p) => ({ status: 'failed', transactionId: p.transactionId, reason: 'Incorrect CVV', field: 'cvv' }));
    mocked.mockImplementation(async (p) => ({ status: 'success', transactionId: p.transactionId, gatewayRef: 'GW' }));
    await pay();
    const id = s.getState().current!.payload.transactionId;
    s.getState().fixCvv();
    s.getState().submit({ ...form, amount: '250' });
    expect(s.getState().current!.payload.transactionId).not.toBe(id);
    expect(s.getState().current!.payload.attempt).toBe(1);
  });

  it('drops the full card number and CVV from memory once paid', async () => {
    mocked.mockImplementation(async (p) => ({ status: 'success', transactionId: p.transactionId, gatewayRef: 'GW' }));
    await pay();
    const card = s.getState().current!.payload.card;
    expect(card.number).toBe('4242');
    expect(card.cvv).toBe('');
  });

  it('submit waits for the one-time code and does not charge yet', () => {
    s.getState().submit(form);
    expect(s.getState().status).toBe('otp');
    expect(mocked).not.toHaveBeenCalled();
    expect(s.getState().history).toHaveLength(0);
  });

  it('a wrong code is rejected and counted; the right one then charges', async () => {
    mocked.mockImplementation(async (p) => ({ status: 'success', transactionId: p.transactionId, gatewayRef: 'GW' }));
    s.getState().submit(form);
    expect(await s.getState().verifyOtp('000000')).toBe(false);
    expect(s.getState().status).toBe('otp');
    expect(s.getState().current!.otpWrong).toBe(1);
    expect(mocked).not.toHaveBeenCalled();
    expect(await s.getState().verifyOtp(BANK.otp)).toBe(true);
    expect(s.getState().status).toBe('success');
    expect(mocked).toHaveBeenCalledTimes(1);
  });

  it('too many wrong codes fail the payment; retry asks for a new code on the same txn id', async () => {
    s.getState().submit(form);
    const id = s.getState().current!.payload.transactionId;
    for (let i = 0; i < MAX_OTP_ATTEMPTS; i++) await s.getState().verifyOtp('111111');
    expect(s.getState().status).toBe('failed');
    expect(s.getState().current!.error!.kind).toBe('otp');
    expect(mocked).not.toHaveBeenCalled();
    expect(s.getState().history).toHaveLength(1);
    await s.getState().retry();
    expect(s.getState().status).toBe('otp');
    expect(s.getState().current!.payload.transactionId).toBe(id);
    expect(s.getState().current!.payload.attempt).toBe(2);
    expect(s.getState().current!.otpWrong).toBe(0);
  });

  it('ignores a second submit while a payment is in flight', () => {
    mocked.mockImplementation(() => new Promise(() => {}));
    s.getState().submit(form);
    s.getState().submit(form);
    void s.getState().verifyOtp(BANK.otp);
    s.getState().submit(form);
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
    const p = pay();
    await vi.advanceTimersByTimeAsync(CLIENT_TIMEOUT_MS);
    await p;
    expect(s.getState().status).toBe('timeout');
    expect(s.getState().history[0].status).toBe('timeout');
  });

  it('records success with the gateway reference and paid-at time', async () => {
    mocked.mockImplementation(async (p) => ({
      status: 'success',
      transactionId: p.transactionId,
      gatewayRef: 'GW-ABC',
    }));
    await pay();
    expect(s.getState().status).toBe('success');
    expect(s.getState().history[0].last4).toBe('4242');
    expect(s.getState().history[0].gatewayRef).toBe('GW-ABC');
    expect(s.getState().current!.result!.gatewayRef).toBe('GW-ABC');
    expect(s.getState().current!.result!.paidAt).toMatch(/^\d{4}-/);
  });
});
