# Design — UI, UX and Components

## 1. Layout
**Desktop (≥ 900px, target 1280px)**: two columns, with the history below.
```
┌───────────────────────────────────────────────────────────┐
│  Checkout                                                 │
├──────────────────────────────┬────────────────────────────┤
│  [ Card preview ]            │  Cardholder name           │
│                              │  Card number      [VISA]   │
│                              │  Expiry   │  CVV           │
│                              │  Amount        [INR ▾]     │
│                              │  [ Pay ₹1,250.00 ]         │
├──────────────────────────────┴────────────────────────────┤
│  Transaction history                                      │
│  ID        Amount     Status     Time                     │
└───────────────────────────────────────────────────────────┘
```
**Mobile (375px)**: one column with the preview on top (scaled to the column width), then the form, then the history as stacked cards instead of a table. Tap targets are at least 44px.

When the status is not Idle, the form area is replaced by the `StatusScreen`. The preview stays visible, which helps the user remember which card they are paying with.

## 2. Components
| Component | Responsibility | Props / state |
|-----------|----------------|---------------|
| `App` | Layout. Chooses between the form and the StatusScreen based on store `status`. | reads store |
| `PaymentForm` | Renders the fields and the submit button, and calls `store.submit`. Wrapped in `<fieldset disabled>` while processing. | uses `usePaymentForm` |
| `Field` | Label, input slot and error `<p id>`. Wires `aria-describedby` and `aria-invalid`. Used by every field. | `id, label, error, children` |
| `CardInput` | Card number input and brand badge. Formats on change and keeps the caret in place. | `value, onChange, onBlur, error, cardType` |
| `CardPreview` | Presentational only. Shows the masked number, name, expiry and brand styling. | `number, name, expiry, cardType` |
| `StatusScreen` | One component with a variant per non-idle state: copy, actions and attempt count. Focuses its heading on mount or state change. | reads store |
| `TransactionHistory` | List of rows, newest first. Empty state: "No payments yet". Each row is a `<button>`. | reads store |
| `TransactionDetail` | Native `<dialog>` opened with `showModal()`, which gives a focus trap and Esc to close for free. Focus goes back to the row that opened it. | `selectedId` |

## 3. Input behaviour
| Field | `inputMode` / `autoComplete` | Behaviour |
|-------|------------------------------|-----------|
| Name | text / `cc-name` | Uppercased only in the preview. The input keeps what the user typed. |
| Card number | `numeric` / `cc-number` | Strips non-digits, groups 4-4-4-4 (Amex 4-6-5), caps the length per brand, and restores the caret after reformatting. |
| Expiry | `numeric` / `cc-exp` | Inserts `/` automatically after MM. Typing `4` becomes `04/`. Backspace over the `/` works. |
| CVV | `numeric` / `cc-csc`, `type="password"` | maxLength 3 or 4 depending on brand. |
| Amount | `decimal` | Allows digits and one `.` with at most 2 decimals. A `<select>` next to it chooses INR or USD. The Pay button shows the formatted amount (`Intl.NumberFormat`). |

## 4. Error display rule
Errors are shown per field and inline under the input, in red text with an icon (never colour alone). **Definitive** errors appear while typing. "Incomplete" errors appear on blur. Full rules: [STATE_MACHINE.md §5](STATE_MACHINE.md). Submit stays disabled until everything is valid, so no errors appear all at once on submit.

## 5. Visual language
- **Tokens (CSS variables):** `--bg`, `--surface`, `--text`, `--muted`, `--border`, `--accent`, `--success`, `--danger`, `--warning`, `--radius: 12px`, and a spacing scale of 4/8/12/16/24/32.
- **Status colours:** success is green, failed is red, timeout is amber and processing is neutral. The colour always comes with an icon and text.
- **Card preview:** an 85.6:54 aspect ratio (`aspect-ratio`), a brand gradient (Visa blue, Mastercard dark orange, Amex teal, unknown graphite), and digits in a monospace font.
- **Contrast:** every text and background pair meets WCAG AA at 4.5:1 or higher.
- **Motion:** only the spinner and a 150ms fade on the status screen. Both are turned off under `prefers-reduced-motion`.

## 6. UX for real-world payments
| Concern | Handling |
|---------|----------|
| Double submit | Button disabled plus `<fieldset disabled>` plus an `if (status==='processing') return` guard in the store |
| Slow network | "Still processing, don't close this page…" after 3s, and a hard stop at 6s with a clear Timeout screen |
| "Was I charged?" | The Timeout copy says that retrying is safe because the same transaction ID is reused. The success screen shows the transaction ID to keep as a reference. |
| Losing input on failure | Form values are kept when the user chooses "Use a different card", so only the card fields need changing |
| Refresh mid-payment | The row is marked "Interrupted — status unknown" instead of spinning forever |
| Sensitive data | CVV is masked. History shows only `•••• 4242`. |

## 7. Accessibility checklist
- [ ] Every input has a visible `<label htmlFor>`.
- [ ] Errors are linked with `aria-describedby`, and the input has `aria-invalid="true"`.
- [ ] The card badge has text ("Visa"). The preview is `aria-hidden`, because the fields themselves carry the information.
- [ ] Status region: `role="status"` / `aria-live="polite"`.
- [ ] Focus moves to the result heading on each state change. "Use a different card" focuses the card number field. "New payment" focuses the name field.
- [ ] The dialog returns focus to the row that opened it.
- [ ] Focus outlines are visible (`:focus-visible`).
- [ ] Tested at 375px and 1280px, and with 200% zoom.
