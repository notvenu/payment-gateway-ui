# TRD — Payment Gateway UI

## 1. Stack
| Concern | Choice | Why |
|---------|--------|-----|
| Build | Vite + React 18 + TypeScript (strict, no `any`) | Fast development server. Deploys to Vercel as static files with no configuration. |
| Global state | **Zustand** (+ `persist` middleware) | See §5 |
| Styling | Plain CSS with custom properties (one `index.css`) | The UI is small, so a CSS framework or library isn't worth it |
| Tests | Vitest | Same config as Vite. Used for utilities and the store. |
| Deploy | Vercel (static) | No backend to deploy, because the gateway is mocked in the frontend |

New runtime dependencies are limited to `zustand`. Everything else uses native platform features: `crypto.randomUUID`, `AbortController`, `Intl.NumberFormat` and `<dialog>`.

## 2. Gateway: frontend mock (not a backend)
The assignment allows either a frontend mock or a backend. A frontend mock means one deployment and no cold starts, and the timeout behaviour is the same in both cases.

```ts
// services/mockGateway.ts
processPayment(payload: PaymentPayload, signal: AbortSignal): Promise<GatewayResponse>
```
- It picks an outcome with `Math.random()`: below 0.60 is success, below 0.85 is failed, otherwise timeout.
- Success and failed settle after `PROCESSING_MS = 2000`. Timeout settles after `TIMEOUT_RESPONSE_MS = 8000`.
- It listens to `signal`. On abort it calls `clearTimeout` and rejects with `signal.reason` (a `DOMException` named `AbortError`). This means no dangling timer can resolve into an already-finished UI.
- **Network errors:** if `navigator.onLine === false`, it rejects at once with `NetworkError` (a custom subclass of `Error`). This is how network errors are kept separate from gateway declines.
- **Idempotency:** the mock keeps an in-memory `Map<transactionId, GatewayResponse>` of **settled** responses. A repeated ID returns the stored result and does not roll a new outcome, just as a real gateway does with idempotency keys. (Declined results are not cached, so a retry after a decline rolls again; otherwise the retry feature could never be demonstrated.)
- **Demo override:** `?outcome=success|failed|timeout` in the URL forces the outcome. It is used by reviewers and in the PRD §7 demo script.

## 3. Data types (`types/index.ts`)
```ts
type CardType = 'visa' | 'mastercard' | 'amex';
type Currency = 'INR' | 'USD';
type PaymentStatus = 'idle' | 'processing' | 'success' | 'failed' | 'timeout';

interface PaymentPayload {
  transactionId: string;        // crypto.randomUUID(), fixed across retries
  attempt: number;              // 1..3
  amount: number;               // major units, 2dp
  currency: Currency;
  card: { number: string; name: string; expiry: string; cvv: string; type: CardType };
}

type GatewayResponse =
  | { status: 'success'; transactionId: string; gatewayRef: string }
  | { status: 'failed';  transactionId: string; reason: string; field?: 'cvv' };  // field: the entry the bank rejected

type PaymentErrorKind = 'declined' | 'timeout' | 'network' | 'unknown';
interface PaymentError { kind: PaymentErrorKind; message: string }  // message is user-facing copy

interface Transaction {           // what is persisted; no PAN or CVV
  id: string;
  amount: number;
  currency: Currency;
  status: Exclude<PaymentStatus, 'idle'>;
  cardType: CardType;
  last4: string;
  cardholderName: string;
  attempts: number;
  failureReason?: string;
  createdAt: string;              // ISO
  updatedAt: string;              // ISO
}
```

## 4. Folder structure
```
src/
  components/  PaymentForm.tsx  CardInput.tsx  Field.tsx  CardPreview.tsx
               StatusScreen.tsx  TransactionHistory.tsx  TransactionDetail.tsx
  hooks/       usePaymentForm.ts      # field values, touched flags, derived errors and validity
               useFocusOnChange.ts    # moves focus to a ref when a key changes
  utils/       card.ts                # detectCardType, formatCardNumber, luhn, maxLength
               validation.ts          # pure validators, one per field
               format.ts              # formatMoney (Intl), formatDate, shortId
               errors.ts              # toPaymentError(unknown) → friendly PaymentError
               *.test.ts
  services/    mockGateway.ts
  store/       paymentStore.ts        # Zustand: lifecycle, current txn, history, selection
  types/       index.ts
  App.tsx  main.tsx  index.css
```
Rule: components only render values and call handlers. Validation, formatting, gateway calls and state transitions live in `utils`, `hooks`, `services` and `store`.

## 5. State management: Zustand
**Why Zustand over Redux Toolkit:** the global state is one slice (the lifecycle, the current transaction and the history) with about 6 actions. Zustand handles this in roughly 80 lines, with no provider, no action types and no thunks. Its `persist` middleware covers the `localStorage` requirement directly, using `partialize` to persist only `history`. Redux Toolkit would add a store, a slice, thunks and a provider for the same result. If the app later grew to several teams and slices, Redux Toolkit's DevTools and conventions would become worth that cost.

### Store shape
```ts
interface PaymentState {
  status: PaymentStatus;
  current: { payload: PaymentPayload; error?: PaymentError } | null; // in memory only
  history: Transaction[];               // persisted
  selectedId: string | null;            // the detail dialog
  // actions
  submit(form: PaymentFormValues): Promise<void>;  // new transaction ID, attempt 1
  retry(): Promise<void>;                          // back to the OTP step, same ID, attempt + 1
  fixCvv(): void;                                  // wrong CVV: form with CVV cleared; `carry` keeps the ID and attempt for the next submit
  reset(): void;                                   // → idle; form values are kept by the form
  select(id: string | null): void;
}
```
- The `AbortController` is a module-level variable, not state, because it isn't serialisable and shouldn't trigger renders.
- `MAX_ATTEMPTS = 3` and `CLIENT_TIMEOUT_MS = 6000` are exported constants.
- **On rehydrate:** if the page was refreshed mid-payment, a `processing` history row gets status `failed` and `failureReason: 'Interrupted — status unknown'`. This keeps a stale spinner row out of the history.

### `run()`: shared by submit and retry
```
if status === 'processing' → return            // double-submit guard
set status=processing; upsert history row (status processing, attempts=n)
controller = new AbortController(); timer = setTimeout(() => controller.abort('timeout'), 6000)
try   res = await processPayment(payload, controller.signal)
      success → status success;  failed → status failed, error {declined, res.reason}
catch err → toPaymentError(err): abort→timeout, NetworkError→network, else unknown
finally clearTimeout(timer); upsert history row with final status/updatedAt
```
`upsert` replaces the row with the same `id`, which is how retries avoid duplicates.

## 6. Error handling
| Source | Detection | Store status | User sees |
|--------|-----------|--------------|-----------|
| Gateway decline | resolved `{status:'failed'}` | `failed` | "Payment declined: Insufficient funds" |
| Client timeout | `AbortError` from our 6s abort | `timeout` | "The bank didn't respond in time. You haven't been charged twice — retrying is safe." |
| Offline / network | `NetworkError` or `TypeError` from fetch | `failed` (kind `network`) | "Couldn't reach the payment server. Check your connection and retry." |
| Anything else | other | `failed` (kind `unknown`) | "Something went wrong. Please try again." (raw error goes to `console.error` only) |

`errors.ts::toPaymentError` is the only place an `unknown` is turned into user-facing copy.

## 7. Validation rules (`utils/validation.ts`)
| Field | Rule | Error copy |
|-------|------|-----------|
| Name | trimmed length 2–26, letters, spaces and `.'-` only | "Enter the name as shown on the card" |
| Number | digits only; length 16 (Visa, Mastercard) or 15 (Amex); passes Luhn; type detected | "Card number is incomplete" / "Card number is invalid" / "We accept Visa, Mastercard and Amex" |
| Expiry | `MM/YY`, month 01–12, not before the current month | "Use MM/YY" / "Invalid month" / "Card has expired" |
| CVV | 3 digits, or 4 for Amex | "CVV must be 3 digits" / "4 digits for Amex" |
| Amount | > 0, at most 2 decimals, at most 1,000,000 | "Enter an amount" / "Max 2 decimal places" / "Amount too large" |

Card detection: Visa `^4`; Mastercard `^5[1-5]` or `^2(2[2-9]|[3-6]\d|7[01]|720)`; Amex `^3[47]`.

## 8. Testing
- `utils/*.test.ts`: detection, formatting, Luhn, every validator branch, and expiry at a month boundary (with a fake clock).
- `store/paymentStore.test.ts`: retry keeps the ID and asks for a new code, history has no duplicates, the 4th attempt is blocked, a wrong CVV is re-entered on the same transaction, OTP limits, the card number and CVV are dropped from memory once paid, and a 6s abort ends in `timeout` (Vitest fake timers plus a mocked gateway).
- Manual: the PRD §7 demo script at 375px and 1280px, keyboard only, plus a screen reader check of live regions.

## 9. Deployment
`npm run build` produces `dist/`, deployed on Vercel with the Vite preset. No environment variables. The README contains the live URL and the repository link.

## Amount limits and conversion
The maximum amount is per currency (₹10,00,000 and $10,000, about the same size at the demo rate). Changing the currency converts the amount at a fixed ₹92 = $1 (`INR_PER_USD`), remembering the original figure so converting back is exact.

## OTP step and memory hygiene
After the card form the store enters `otp` (simulated code `123456`, three wrong codes fail the payment with no charge). A settled payment replaces the full card number with its last 4 digits and clears the CVV in `current`, and the form is cleared.
