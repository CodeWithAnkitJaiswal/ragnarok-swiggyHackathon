# Decision log

> Why the model looks the way it does, in order. **Concept prototype. Not a live Swiggy product.**

## Strategic decisions (approved)

1. **Positioning:** hybrid of a campus extension of Swiggy Daily and a digitisation layer for existing messes.
2. **Subscription:** Anchor Pass is the flagship (one kitchen, one slot). Guest Meals are separate orders. 80:20 cross-kitchen credits were dropped: they would have complicated settlement and broken single-kitchen batching.
3. **Two-level confirmation:** a non-binding weekly plan, and binding at each meal's own cutoff.
4. **Validity model:** plans of 7, 20, 24, 26 and 30 meals with fixed validity (10, 28, 32, 35, 40 days) replace skip-extension caps. Holds cover declared breaks.
5. **Delivery:** hybrid fulfilment. Delivery plans are sold only in Live clusters. Delivery promised at purchase is honoured through a fallback ladder, never converted to pickup without consent.
6. **Settlement:** T+2 default. Locked-meal advance only as a simulated option pending legal review. No advances against non-binding plans.
7. **Commercial model:** usage-based fee per served meal beat flat SaaS, per-subscriber and hybrid fees on cost coverage. Lower fee for kitchen-brought customers, one-time capped first-plan fee for Swiggy-acquired ones.
8. **Health+:** kitchen-provided in the MVP. Instamart is Phase 2 (read-only preview).
9. **Share My Meal** replaces the paid Meal Rescue marketplace and is secondary.
10. **AI** is roadmap only.

## v2 refinements applied to the build

| # | Change | Why |
| --- | --- | --- |
| R1 | Flat 15% unused-credit fee replaced by **usage-based repricing** (`C(k, r) = k × unitPrice(t(k + r))`, refund never negative, monotonic, ladder validated) | Protects kitchens from discount arbitrage while staying student-friendly; no breakage income |
| R2 | **Combined subscriptions** with separate internal ledgers and settlements | One payment, one calendar, independent kitchens |
| R3 | **Corrected delivery probabilities** (3.15% and 0.24%) and four distinct cost-recovery classes; carrying cap and overflow; correlated shocks | Earlier figures 2.7% and 0.1% were normal approximations and wrong |
| R4 | **Dietary safety**: never auto-substitute an incompatible variant; consent flow; restore credit when nothing fits | Safety |
| R5 | **State consistency**: Planned, Forecast, Locked and so on; a skip before cutoff changes planned and projected quantities, never locked production; idempotent commands | The original AC-1 implied locked production would fall |
| R6 | Commercial figures labelled as configurable illustrative hypotheses | Not Swiggy rates |

## Findings during the build

- **Probabilities.** Exact binomial gives P(n<7 | 14, 70%) = 3.15% and P(n<7 | 14, 80%) = 0.24%, matching the approved corrections.
- **Shock table discrepancy.** The approved plan listed −35.3 per cluster-day for an undeclared break (q = 0.15) under "always run Swiggy". The exact expectation under that policy with doorstep overflow is **−54.37**, and −14.03 for exams and festivals. The adaptive policy's figures in the plan (+14.8, +2.9, +4.2, weighted +11.4) reproduce. The weighted year for "always run" is therefore **₹0.34**, not ₹2.3. Documents and the app use the computed values.
- **Contribution rounding.** Realistic contribution per subscriber-month comes out at ₹32 and LTV at ₹104, matching the plan.
- **Cooling-off.** With a meal Locked, cancelling inside 24 hours uses the usage-based rule; the test confirms a 1-meal charge uses the 7-plan rate (₹81) because `t(1)` is the smallest plan that fits.
- **A first Playwright run failed** because the cart lived only in memory and page reloads wiped it. The cart is now kept in `sessionStorage`.
- **The Demo Studio's kitchen view** initially tracked "tomorrow" relative to the demo clock, so it drifted past midnight. It now pins an absolute date.
- **Image sourcing.** Open-licence photos from Wikimedia Commons: some matches were wrong (onion shoots for sprouts, antique glass for milk). Sprouts were replaced; the milk photo was dropped for a placeholder tile.

## Things deliberately not done

Real payment, real authentication, a live MCP call, Supabase wiring, Hindi, AI planning, Open Pass, paid Meal Rescue, Instamart ordering, any regulatory or competitor claim beyond what is in the verification log.
