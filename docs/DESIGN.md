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
Direction: calm, exact, reassuring. World: receipts and ledgers.
- **Page:** a hosted-payment layout. Header with the merchant mark and name, "Cards are never stored" and a History button. A summary pane (who you are paying, amount due that follows the amount field, invoice details, live card preview, accepted cards) beside the "Pay by card" form pane. The amount is pre-filled from the invoice but stays editable. History is a side drawer opened from the header, and each row opens a detail dialog. Merchant and invoice come from `src/config.ts`.
- **Surfaces:** one graphite ramp (`#fafafa` page, `#fff` panels, `#f4f4f5` raised), three text roles, hairline borders at 8% opacity. Input borders are stronger (50%) to keep 3:1 contrast.
- **Accent:** one ink teal (`#0f5c55`) for the primary action and focus ring. Success, failed and timeout colours appear only on marks and status dots.
- **Type:** Geist for the interface and Geist Mono for IDs, dates and card digits (both self-hosted via fontsource). Weights 400 and 500 only, sentence case, no tracked uppercase.
- **Icons:** one inline line-icon set, 1.5 stroke, in the text colour.
- **Card preview:** a matte object with a flat brand material, chip, embossed mono digits and a neutral sheen.
- **Signature:** results and the detail dialog are a receipt slip with a tear line and a mono transaction ID.
- **Spacing:** 4px grid. **Radius:** controls 8, cards and panels 16.
- **Motion:** one easing curve, 150ms for feedback, 300ms for the result entrance. Button press scales to 0.98. Everything is disabled or slowed under `prefers-reduced-motion`.
- **Contrast:** all text and control boundaries meet WCAG AA.

## 5a. Concept card
- **Idea:** the card feeds a terminal and comes out as a printed receipt.
- **Metaphor:** a point-of-sale terminal and thermal paper.
- **Motion verb:** print. Stepped and mechanical (`steps()` easing), never springy.
- **Signature:** while processing, a stepped scan band reads the card; on any result the slip prints top-down (900ms, 18 steps) with its tear line and mono transaction ID.
- **At rest:** still. One 1.2s sheen sweeps the card when its brand is first detected, and under a fine pointer the card tilts up to 3 degrees toward the cursor. Both are off for touch and reduced motion.
- **Supporting motion:** the amount ticks only the characters that change; primary and secondary buttons fill in six steps on hover (the print verb, not a colour swap); the form enters with one 40ms stagger.
- **Screenshot frame:** the card beside a freshly printed slip.
- **Scaled to the brief:** no loader, WebGL, smooth-scroll or page transitions. This is a single-screen checkout where speed and clarity are the job. Motion stays on `transform`, `opacity` and `clip-path`, and everything is disabled under `prefers-reduced-motion`.
- **QA (production build):** zero audit FAILs, one `<h1>`, skip link first in the tab order, no axe contrast or ARIA violations after fixes, mobile LCP about 2.1s on the throttled profile, CLS 0. Canonical, OG image and sitemap wait for the production URL.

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
