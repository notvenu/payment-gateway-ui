# PRD — Payment Gateway UI

## 1. Problem
We need a checkout UI that takes card details, sends them to a simulated gateway, and handles every result a real gateway can produce: success, decline, timeout and network loss. It must never leave the user unsure whether they paid. No third-party payment SDKs are allowed.

## 2. Goals
| # | Goal | Measured by |
|---|------|-------------|
| G1 | A user can complete a valid payment without guessing at the field formats | Inline errors, auto-formatting, submit enabled only when valid |
| G2 | The user always knows the payment's state | One distinct screen for each of the 5 states; no silent waits |
| G3 | Failures can be recovered safely | Retry up to 3 attempts on the same transaction ID, with no duplicate history rows |
| G4 | Past payments can be reviewed | History survives a page refresh, and each row opens a detail view |
| G5 | Everyone can use it | Works at 375px and 1280px, labelled inputs, aria-describedby on errors, focus managed |

## 3. Non-goals
- Real money movement, PCI compliance, real 3-D Secure (the OTP step is a simulation: code 123456), and saved cards.
- Accounts and authentication.
- A real backend. The gateway is mocked in the frontend (see TRD §2).
- Refunds, cancellation after submit, and partial payments.

## 4. Users and scenarios
- **Payer on a phone (375px).** Types the card number with a numeric keypad, sees the card brand, and pays.
- **Payer whose card is declined.** Sees why ("Insufficient funds") and the attempt count, then retries or switches card.
- **Payer on a slow network.** Sees "Still processing…" and gets a clear timeout message at 6s, not an endless spinner.
- **Returning payer.** Refreshes the page, still sees past transactions, and opens one to check its status.

## 5. Functional requirements

### FR-1 Payment form
| ID | Requirement |
|----|-------------|
| FR-1.1 | Fields: cardholder name, card number, expiry (MM/YY), CVV, amount and currency (INR or USD). |
| FR-1.2 | Validation runs per field in real time. An error shows on blur, or while typing once the input is definitively wrong (see DESIGN §4). Errors never appear all at once on submit. |
| FR-1.3 | Submit stays disabled until every field is valid. |
| FR-1.4 | Every input has a visible `<label>`. Each error is linked to its input with `aria-describedby`, and the input gets `aria-invalid`. |

### FR-2 Card handling
| ID | Requirement |
|----|-------------|
| FR-2.1 | The card number auto-formats with spaces: `4242 4242 4242 4242` (Amex uses `3782 822463 10005`, see the assumptions). |
| FR-2.2 | The card type is detected from the leading digits and shown as a badge: Visa, Mastercard or Amex. |
| FR-2.3 | The expiry auto-inserts `/`, rejects month 00 and months above 12, and rejects past months. The current month is still valid. |
| FR-2.4 | CVV is 3 digits, or 4 digits for Amex. It is re-validated when the card type changes. |
| FR-2.5 | The amount must be greater than 0 with at most 2 decimals, up to a maximum of 10,00,000. The currency selector offers INR and USD. |

### FR-3 Live card preview
The preview shows the card number (masked placeholder for digits not yet typed), the cardholder name and the expiry. It updates on every keystroke and is styled by card brand.

### FR-4 Payment lifecycle
States: **Idle → Processing → Success | Failed | Timeout** (full map in [STATE_MACHINE.md](STATE_MACHINE.md)). Processing lasts about 2s for normal outcomes, and each outcome has its own result screen.

### FR-5 Gateway simulation
`services/mockGateway.ts`: `processPayment(payload, signal): Promise<GatewayResponse>`.
- Success about 60% of the time (after ~2s).
- Failed with a reason about 25% of the time (after ~2s). The reason is one of: Insufficient funds, Card declined, Do not honour, Incorrect CVV.
- Timeout about 15% of the time: it responds after 8s.
- The frontend aborts at 6s with an `AbortController`, which leads to the **Timeout** state.

### FR-6 Failure and retry
| ID | Requirement |
|----|-------------|
| FR-6.1 | Failed and Timeout screens offer **Retry**. Every retry returns to the OTP step for a fresh code before the payment is attempted again. |
| FR-6.2 | A transaction gets at most 3 attempts. The UI shows "Attempt N of 3". |
| FR-6.3 | After the 3rd failed attempt, Retry is disabled and a final failure message is shown. |
| FR-6.4 | Retries reuse the same transaction ID, so the history row is updated in place and never duplicated. |
| FR-6.6 | A wrong CVV (a decline a retry cannot fix) offers **Re-enter CVV** instead of Retry. It clears and focuses the CVV field, keeps the other values, and the next submit continues the same transaction and attempt count. |
| FR-6.5 | "Use a different card" returns to the form with its values kept. Submitting from there creates a **new** transaction, because the payload changed. |

### FR-7 Transaction history
Each row shows the ID (shortened, with the full ID in the detail view), amount and currency, a status badge and a timestamp. The history is stored in `localStorage` and survives a refresh. Clicking a row opens a detail view with brand, last 4 digits, attempts, failure reason, and created and updated times.

### FR-8 Idempotency
`crypto.randomUUID()` creates the transaction ID once, before the first attempt. Every request for that payment carries the same ID.

## 6. Non-functional requirements
- **Security:** CVV and the full card number are never persisted and never shown in history. Only the brand and last 4 digits are stored.
- **Error copy:** Raw `Error` objects and stack traces never reach the UI. Every error maps to a friendly message.
- **Responsiveness:** No horizontal scroll at 375px. Desktop at 1280px uses two columns: form and preview, then history.
- **Accessibility:** Fully usable by keyboard. Status changes are announced (`aria-live`). Focus moves deliberately on every state change.
- **Reliability:** Double submission is impossible (disabled UI plus a guard in the store).

## 7. Acceptance criteria (demo script)
1. An empty form has Submit disabled. Typing `4242…` shows the Visa badge and formats the number. The preview updates.
2. Entering `12/20` shows "Card has expired". Typing `378282246310005` switches to Amex, and the CVV then requires 4 digits.
3. Submitting shows Processing (~2s). Double-clicking does not start a second request.
4. Forcing a failure (`?outcome=failed`) shows the reason, "Attempt 1 of 3" and Retry. Each retry asks for a new code; retrying twice more ends at the final failure, with Retry disabled. `?outcome=failed&decline=cvv` forces the wrong-CVV decline, which offers Re-enter CVV instead.
5. Forcing a timeout (`?outcome=timeout`) shows the Timeout screen at 6s, not 8s.
6. After a refresh the history is still there and has one row per transaction (not one per attempt). Clicking a row opens its details.
7. At 375px there is no overflow. Tabbing through the whole flow works, and after a result screen appears, focus is on its heading.

## 8. Assumptions
- The Amex number is grouped 4-6-5, which is how Amex numbers are printed. All other cards are grouped every 4 digits.
- Card numbers must pass the Luhn check. This matches real gateways and catches typos before the request is sent.
- Only Visa, Mastercard and Amex are accepted. Other card numbers get the error "We accept Visa, Mastercard and Amex".
- A timeout is treated as **unknown outcome, safe to retry** because the transaction ID is the same. See RISKS R-1.
