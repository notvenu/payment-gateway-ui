# Implementation Plan and Commit Map

Each milestone is one or more commits, following the brief's requirement of "at least one commit per completed section".

| # | Milestone | Deliverables | Commit message(s) | Done when |
|---|-----------|--------------|-------------------|-----------|
| 0 | Scaffold | Vite React-TS, strict tsconfig, Vitest, folders, docs | `chore: scaffold vite react-ts app with docs` | `npm run dev` and `npm test` pass |
| 1 | Types and utils | `types/`, `utils/card.ts`, `validation.ts`, `format.ts` and tests | `feat(utils): card detection, formatting, luhn and validators` | Unit tests green |
| 2 | Payment form | `Field`, `CardInput`, `PaymentForm`, `usePaymentForm` | `feat(form): payment form with real-time validation` | PRD §7 steps 1–2 |
| 3 | Card preview | `CardPreview` | `feat(preview): live card preview` | Updates on each keystroke |
| 4 | Gateway | `services/mockGateway.ts`, `utils/errors.ts` | `feat(gateway): mock gateway with abort and outcome override` | Manual check of the 3 outcomes |
| 5 | Store and lifecycle | `store/paymentStore.ts`, `StatusScreen` | `feat(store): payment lifecycle with zustand` | PRD §7 step 3 and the 6s timeout |
| 6 | Retry | Attempt counter, final failure, same ID | `feat(retry): retry up to 3 attempts reusing txn id` | PRD §7 step 4; store tests green |
| 7 | History | `TransactionHistory`, `TransactionDetail`, persist, rehydrate fix | `feat(history): persisted transaction history with detail view` | PRD §7 step 6 |
| 8 | Responsiveness and accessibility | CSS for 375px and 1280px, focus management, live regions | `feat(a11y): focus management and responsive layout` | DESIGN §7 checklist |
| 9 | Ship | README, Vercel deployment | `docs: readme with setup, assumptions, live link` | Live URL works |

## Definition of done (whole project)
- `tsc --noEmit` reports no errors, and there is no `any`.
- `npm test` is green.
- The PRD §7 demo script passes on the deployed URL at 375px and 1280px.
- The README lists the setup, the scripts, the `?outcome=` override, the assumptions (RISKS §3), the Zustand justification (TRD §5), and anything left incomplete.
