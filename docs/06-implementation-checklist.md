# Implementation checklist

> Status reflects the repository at the time of writing. `[x]` done and tested, `[~]` done, partly tested or simulated, `[ ]` not done.

## P0: essential demonstration

- [x] Swiggy-native home entry for MealPass (`/`)
- [x] Kitchen discovery with filters and eligibility; compare up to 3 (`e2e`: journey)
- [x] Kitchen profile with 7-day menu, ingredients and allergens, disclosure, plans
- [x] Plan builder and **combined checkout** (₹3,490 for lunch 26 + dinner 20; `engine.test`, `p1-flows.spec`)
- [x] Student dashboard with Available / Planned / Confirmed / Eaten
- [x] Interactive weekly calendar with meal rows
- [x] **Skip with credit restoration and live effect preview**; undo until cutoff (`engine.test`, `student-journey.spec`)
- [x] Health+ add-ons with cascade and dietary gate
- [x] Kitchen production dashboard: Planned vs Forecast vs Locked, add-on prep, projected earnings
- [x] Community delivery batch dashboard with cost-recovery class
- [x] **Synchronised state across all interfaces** and Demo Studio (`studio.spec`)
- [x] Demo reset and clock controls

## P1: additional differentiation

- [x] Guest meals with atomic swap (`engine.test`, `p1-flows.spec`)
- [x] Dine-in, pickup and delivery switching with asymmetric rules
- [x] Share My Meal with diet and allergen checks
- [~] Delivery tracking with QR and OTP (**SIM**)
- [x] Settlement projections and T+2 payable lines
- [x] Holiday hold with preview
- [x] Usage-based refund calculator, expiry centre, cancel preview, grace extension
- [~] Swiggy MCP: documented-schema mock plus an optional live proxy. **Live not exercised [U]**; Backup Meal flow built on it

## P2: polish

- [x] Unit economics, sensitivity, fee-model and provider ROI views
- [x] Density scenarios: probability tables, correlated shocks, seeded Monte Carlo, threshold calculator
- [x] Assumptions editor with recalculation and ladder validation
- [~] Instamart preview (read-only search through the same adapter)
- [~] Supabase migration (`supabase/migrations/0001_init.sql`); **adapter not wired**
- [ ] Hindi labels
- [ ] Extended edge cases beyond the domain tests
- [ ] Advanced analytics beyond the activity feed

## Not in the prototype (by decision)

AI meal planning, advanced demand forecasting, Open Pass, paid Meal Rescue, Instamart ordering, a real payment gateway.

## Acceptance criteria coverage

AC-1 to AC-21 map to automated tests; see PRD section 29.

## Verification commands

```
npm run typecheck
npm test
npm run build
npm run e2e        # needs a server on :3100. Prefer the production build: npm run build; npx next start -p 3100
                   # (a cold dev server can time out while three Studio windows compile at once)
```
