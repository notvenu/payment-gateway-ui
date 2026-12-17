# Payment Gateway UI

React + TypeScript + Zustand checkout flow against a **mock gateway** (no payment SDKs).
Handles the full lifecycle: Idle → Processing → Success | Failed | Timeout, with retries, idempotent transaction IDs and persisted history.

- **Live demo:** _add after deploy_
- **Repo:** _add after push_

## Run
```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit + store tests (vitest)
npm run build      # typecheck + production build -> dist/
```
Requires Node 18+ and a secure context (HTTPS or localhost) for `crypto.randomUUID()`.

## OTP step

After the card details the bank asks for a one-time code. This is a simulation: the correct code is `123456`, three wrong codes fail the payment (no charge), and the code can be entered in the page or on a simulated page of a fictional bank. It sits on top of the five required states as an extra `otp` state.

## Tests

`npm test` runs the unit tests (store, validation, card and currency utils). `npm run build && npm run e2e` drives the whole flow in a real browser: OTP and the bank page, wrong CVV re-entry, retry asking for a new code, currency conversion, the history filter and the intro. `BROWSER=firefox` and `NO_VT=1` (a browser without View Transitions) are supported.

## Try each outcome
Outcomes are random (60% success / 25% declined / 15% timeout). To force one, add a query param:
`/?outcome=success`, `/?outcome=failed`, `/?outcome=timeout`. `/?outcome=failed&decline=cvv` forces the wrong-CVV decline, and `?nointro` skips the intro (which otherwise plays once per browser session).
Test card: `4242 4242 4242 4242` (Visa), `3782 822463 10005` (Amex, 4-digit CVV), any future expiry.

## Structure
```
src/components  PaymentForm, CardInput, Field, CardPreview, StatusScreen, HistoryDrawer, TransactionHistory, TransactionDetail
src/hooks       usePaymentForm (field state, errors, validity), useFocusOnChange
src/utils       card (detect/format/luhn), validation, format, errors
src/services    mockGateway (payload + AbortSignal -> Promise)
src/store       paymentStore (Zustand: lifecycle, retry, persisted history)
src/types       shared interfaces
docs/           PRD, TRD, DESIGN, STATE_MACHINE, RISKS_AND_SCOPE, PLAN
```

## Customising
The merchant name, invoice number, description, due date and pre-filled amount live in `src/config.ts`. The merchant ("Brightwater Studio") is a fictional placeholder.

## Key decisions
- **Zustand over Redux Toolkit:** one small slice (lifecycle + history, ~6 actions). Its `persist` middleware covers the localStorage requirement; RTK would add a slice, thunks and a provider for the same result.
- **Mock gateway in the frontend:** allowed by the brief; one deployment, no cold starts. It listens to the `AbortSignal` and clears its timer on abort. Timeout outcome responds after 8s, the client aborts at 6s.
- **Idempotency:** `crypto.randomUUID()` once per payment; every retry reuses it and updates the same history row. The mock returns an already-settled success for a repeated ID, like a real gateway honouring an idempotency key.
- **Errors:** decline, timeout and network failures are separate kinds; `utils/errors.ts` is the only place a thrown value becomes user copy.
- **Sensitive data:** card number and CVV live only in memory. History stores brand, last 4 and name.

## Assumptions
- "Max 3 retries" = 3 attempts in total ("Attempt N of 3").
- Amex numbers group 4-6-5 (as printed on real cards); others group every 4 digits.
- Card numbers must pass the Luhn check; only Visa, Mastercard and Amex are accepted.
- Max amount 1,000,000; history capped at the 50 most recent transactions.
- A refresh mid-payment marks that row "Interrupted — status unknown" rather than leaving it processing.
- The mock only remembers settled successes by transaction ID (in memory). Declines are not cached so retries can be demonstrated.

- The amount is a user-entered field with an INR/USD selector, as the brief requires. It is pre-filled from the placeholder invoice in `src/config.ts` and can be changed or cleared. Switching currency converts the amount at a fixed demo rate of ₹92 = $1 (`INR_PER_USD` in `src/config.ts`); switching back restores the original figure.
- A ~2s intro plays on load (card feeds into a terminal, receipt prints, curtain lifts). Any key or click skips it, `?nointro` disables it, and reduced motion skips it.

## Known limitations
- No real backend; the idempotency cache resets on page refresh.
- No cancel button during processing; no dark mode.
