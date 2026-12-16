# Risks and Scope

## 1. Scope
**In scope (must ship, in priority order from the brief's "partial submission" guidance)**
1. Payment form with real-time validation and the submit button gated on validity.
2. Lifecycle states: Idle, Processing, Success, Failed and Timeout.
3. Retry: 3 attempts, same transaction ID.
4. Card formatting, detection badge and live preview.
5. Mock gateway with 60/25/15 outcomes and a 6s abort.
6. History persisted in `localStorage`, with a detail view.
7. Responsiveness, accessibility and focus management.
8. README, Vercel deployment, and commits per section.

**Out of scope**
Real backend, real payments, PCI or tokenisation, 3-D Secure, saved cards, refunds, i18n beyond formatting money in INR or USD, dark mode, server-side history, a cancel button during processing, and a card flip animation.

**Nice to have (only if time allows)**
Clear history button, filtering history by status, and a dark mode via `prefers-color-scheme`.

## 2. Risks
| ID | Risk | Likelihood | Impact | Mitigation |
|----|------|-----------|--------|------------|
| R-1 | **Timeout ≠ failure.** In real life, a request aborted at 6s may still succeed on the server, so the user could pay twice. | High (by design: 15%) | High | Retry reuses the transaction ID. The mock (like real gateways) returns the stored result for a repeated ID. The copy says "retrying is safe". Documented as an assumption. |
| R-2 | Dangling mock timer settles after the abort and overwrites the Timeout state | Med | High | The mock calls `clearTimeout` on `signal` abort. The store ignores responses whose `txnId` or attempt doesn't match `current`. |
| R-3 | Double submission from a fast double-click or Enter plus click | Med | High | Store guard, disabled button and disabled fieldset |
| R-4 | Caret jumps when reformatting the card number mid-string | High | Low/Med | Recalculate the caret from the count of digits before it, then call `setSelectionRange` after the render |
| R-5 | Expiry edge cases: the current month, timezone, and YY rollover | Med | Med | Compare `(YY, MM)` with the local `(year % 100, month)`. The current month is valid. Unit tests use a fake clock. |
| R-6 | `localStorage` is unavailable (Safari private mode) or the data is corrupt | Low | Med | Zustand `persist` falls back to in-memory. Parse errors are caught and the history resets to `[]`. |
| R-7 | `crypto.randomUUID` is missing (it needs a secure context) | Low | High | Vercel serves HTTPS and localhost counts as secure. Documented in the README. |
| R-8 | Sensitive data leaks into storage or logs | Med | High | `partialize` persists only `history`. `Transaction` has no PAN or CVV fields (the type system enforces it). No payload logging. |
| R-9 | Random outcomes make the demo or review flaky | High | Med | `?outcome=` URL override, and unit tests mock the gateway |
| R-10 | History grows without limit | Low | Low | Cap at the 50 most recent entries |
| R-11 | Deadline pressure | Med | High | Build in the order of the scope list above, commit per section, and record unfinished items in the README |

## 3. Assumptions
- A frontend mock is acceptable, because the brief explicitly allows it.
- "Max 3 retries" means **3 attempts in total**, displayed as "Attempt N of 3".
- Amounts are in major units (₹ / $) with at most 2 decimals. The maximum is 1,000,000.
- Timestamps are shown in the user's locale and timezone, and stored as ISO in UTC.
- The history is per browser (`localStorage`), not per user.
