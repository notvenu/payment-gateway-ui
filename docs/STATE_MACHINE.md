# States and Transitions

## 1. Payment lifecycle
```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Processing: submit (valid form) / new txnId, attempt=1
  Processing --> Success: gateway success (~2s)
  Processing --> Failed: gateway decline | network error | unknown error
  Processing --> Timeout: 6s client abort
  Failed --> Otp: retry [attempt < 3] / same txnId, attempt+1, a fresh code is required
  Timeout --> Otp: retry [attempt < 3] / same txnId, attempt+1, a fresh code is required
  Failed --> Idle: wrong CVV → "Re-enter CVV" [attempt < 3] / CVV cleared, same txnId carried, attempt+1
  Failed --> Idle: "Use a different card" / keep form values
  Timeout --> Idle: "Use a different card"
  Idle --> Otp: submit / simulated bank hand-off (~1.5s), then code entry (inline or on the bank page)
  Otp --> Processing: correct code (123456) / verifying ~0.9s, then gateway call
  Otp --> Failed: 3 wrong codes / kind otp, no charge
  Success --> Idle: "Back to home" / clear form
  Failed --> Idle: final failure → "Start over" [attempt = 3]
  Timeout --> Idle: final failure → "Start over" [attempt = 3]
```

## 2. Transition table
| From | Event | Guard | To | Side effects |
|------|-------|-------|----|--------------|
| Idle | `submit` | form valid, status ≠ processing | Processing | `txnId = randomUUID()`, `attempt = 1`, add history row (`processing`), start 6s abort timer |
| Processing | gateway resolves `success` | — | Success | update row → `success`, clear timer |
| Processing | gateway resolves `failed` | — | Failed | `error = {declined, reason}`, update row → `failed` + reason |
| Processing | `NetworkError` | — | Failed | `error = {network}`, update row |
| Processing | abort at 6s | — | Timeout | mock clears its 8s timer; update row → `timeout` |
| Processing | `submit` / `retry` | — | *(ignored)* | double-submit guard |
| Failed / Timeout | `retry` | `attempt < 3`, error is not `cvv` | Otp | **same `txnId`**, `attempt++`; a new code is needed before the gateway is called again, so no row is added |
| Failed (kind `cvv`) | `fixCvv` | `attempt < 3` | Idle | the gateway rejected the CVV, which a retry cannot fix: the CVV field is cleared and focused, `carry = {txnId, attempt+1}`, and the next submit continues the **same** transaction (no new row) |
| Failed / Timeout | `retry` | `attempt = 3` | *(blocked)* | Retry button is disabled; the action returns early as well |
| Failed / Timeout | `editCard` | — | Idle | `current = null`; form keeps its values; the next submit gets a **new** `txnId` |
| Success | `newPayment` | — | Idle | `current = null`; form is cleared |
| *(page load)* | rehydrate | row status `processing` | — | row → `failed`, reason "Interrupted — status unknown" |

## 3. Attempt counter rules
- Attempt 1 is the first submit. "Attempt N of 3" is shown on Processing (only when N > 1) and on Failed and Timeout.
- The Failed and Timeout screens decide between "retry available" and "final failure" with `attempt < MAX_ATTEMPTS`.
- Final failure copy: "We couldn't complete this payment after 3 attempts. No money was taken. Try a different card or come back later."

## 4. Screen per state
| State | Screen | Focus target on enter | Live announcement |
|-------|--------|----------------------|-------------------|
| Idle | Form + preview | Cardholder name (only after returning from a result screen, not on first load) | — |
| Processing | Spinner, amount, "Attempt N of 3"; "Still processing…" after 3s | Status heading | `aria-live="polite"`: "Processing payment" |
| Otp | "Contacting your bank" wait, then code field with Resend, a cancel action and an "Enter the code on your bank's website" option (full-page simulated bank, fictional) | Code field | "Contacting your bank" |
| Success | Thermal-style receipt (merchant, date, invoice, card, total, txn ID, reference), Print, Copy ID, "Back to home"; the summary pane steps aside | Success heading | "Payment successful" |
| Failed | Reason, attempt count, Retry (or "Re-enter CVV" for a wrong CVV) / Use a different card | Failed heading | "Payment failed: {reason}" |
| Timeout | Timeout copy, attempt count, Retry / Use a different card | Timeout heading | "Payment timed out" |

Headings have `tabIndex={-1}` so they can take focus without becoming tab stops.

## 5. Form field state (local, `usePaymentForm`)
Each field moves through **pristine → dirty → touched**:
- **pristine:** no error shown.
- **dirty (typing):** an error shows only if it is *definitive*. For example: an invalid character, a full-length number that fails Luhn, a complete expiry in the past, or an unsupported card prefix. "Incomplete" errors stay hidden while the user types.
- **touched (blurred once):** every error shows, including "incomplete".

`isValid` is derived from the values (`every validator returns null`). It is never stored, which keeps it from drifting out of sync with the inputs.

## 6. Transaction history row lifecycle
```mermaid
stateDiagram-v2
  [*] --> processing: first submit
  processing --> success
  processing --> failed
  processing --> timeout
  failed --> otp: retry (same row)
  timeout --> otp: retry (same row)
```
A row is created once per `txnId` and is only updated in place after that.
