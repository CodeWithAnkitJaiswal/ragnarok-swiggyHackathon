# Unit economics

> **Concept prototype. Not a live Swiggy product.** Every figure is an illustrative pilot hypothesis [A], computed from `src/domain/config.ts` by `src/domain/economics.ts` and `src/domain/delivery.ts`. Nothing is hardcoded in the app. Tables are generated into [`generated/economics-tables.md`](generated/economics-tables.md) so they cannot drift from code. Refresh with `GEN_DOCS=1 npx vitest run tests/gen-docs.test.ts`.

## What is and is not included

Included: technology fee, payment, support and refund provisions (₹2.0 per meal), delivery tracking (₹0.5), delivery fee and run cost, mess stipend, refund processing (₹5 per refund event). Excluded: GST and other taxes [U], CAC (shown separately), fixed team and tooling costs, working capital for advances, the Delivery Variance Reserve beyond what the class shows.

GMV, revenue, contribution and net profit are different numbers. A student's prepayment is a **liability** until meals are served. Fees are recognised when meals are served. GMV is the consumption charge, not the prepayment. There is no breakage income.

## Where to read each table

| Question | Table in generated file |
| --- | --- |
| What does a student pay and get back? | Price ladder; Usage-based refund table |
| What does Swiggy earn per meal in each mode? | Contribution per meal to Swiggy |
| Who pays for a delivery run of n meals? | Delivery cost-recovery classes |
| How likely is a small batch? | Probability of a small batch |
| What happens in holidays, exams and breaks? | Correlated shocks |
| How should the activation threshold move? | Activation threshold calculator grid |
| Can this make money? | Scenarios per subscriber-month; Sensitivity |
| Why a usage-based fee? | Provider fee models; Provider ROI |

## Key readings (from the generated tables)

1. **Fee-only break-even is 9 meals** at ₹84 and ₹10. At 8 meals the technology-fee contribution covers the gap. At 7 meals the Delivery Variance Reserve pays. Below that the mess delivers for a stipend, which is cheaper than a Swiggy run when fewer than about 10.5 meals ride.
2. **Provider-managed fulfilment wins at small batches** and is why the mess is the default fulfiller wherever it has staff.
3. **The 14-subscriber threshold is a calculator output, not a finding.** With a 70% confirmation rate, ₹2 tolerance and a 5% small-batch risk limit it comes out at 14 for ₹84 and ₹10; at ₹100 per run and ₹8 per delivery it is 15; at ₹60 per run it is still 14 because the risk limit dominates. Change the inputs and it moves.
4. **Independent-confirmation maths overstates stability.** At 14 subscribers P(n < 7) is 3.15% at 70% confirmation and 0.24% at 80%, but correlated shocks (exams, festivals, breaks) make an always-run policy negative and leave the adaptive policy positive.
5. **Margins are thin.** About ₹18, ₹32 and ₹52 per subscriber-month (conservative, realistic, optimistic). Swiggy-acquired customers pay back only in the realistic and optimistic cases (LTV/CAC 1.44 and 3.50; 0.62 in the conservative case).
6. **City break-even** needs about 5,400, 3,200 or 1,900 active subscribers at ₹1 lakh a month overhead. That is a market-size question to validate, not an assumption to assert.
7. **A flat SaaS fee loses money on larger kitchens.** Only usage-based pricing covers cost at 15, 50 and 150 subscribers.
8. **Provider ROI.** A 50-subscriber mess pays about ₹4,388 a month and needs about 4 to 9 incremental subscribers to break even. Digitisation alone is not a sufficient reason to join.

## Pilot budget (about 12 weeks) [A]

About ₹3.1 lakh plus about ₹0.5 lakh of recoverable float: field onboarding ₹1.5 L, acquisition ₹0.33 L, delivery shortfall reserve ₹0.3 L, tooling ₹0.25 L, support and audits ₹0.3 L, 15% contingency. Worst-case exposure of one stuck cluster: a ₹34 daily shortfall at 5 meals over 40 days is about ₹1,360, so the reserve cap bounds delivery risk. The pilot buys evidence; it does not pay for itself.

## How to change the assumptions

Operations dashboard → Assumptions. Edit values and press Save and recalculate. The ladder is validated on save (a ladder that could make one more meal cheaper is rejected). All tables on the Unit economics and Density scenarios tabs recalculate, and the illustrative label stays visible.
