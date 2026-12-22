# Business rules

> **Concept prototype. Not a live Swiggy product.** All numbers are configurable pilot hypotheses [A]. Source of truth in code: `src/domain/config.ts` (defaults) and `src/domain/engine.ts` (behaviour). Every rule below is covered by an automated test.

## 1. Configuration (illustrative [A])

Base meal price ₹75; ladder 7/10d/₹81, 20/28d/₹77, 24/32d/₹76, 26/35d/₹75, 30/40d/₹73. Technology fee 4.5% (minimum ₹2.5). First-plan acquisition 12% capped ₹200 per subscriber. Guest fee 10%. Add-on fee 4.5%. Community delivery fee ₹10 (locked at purchase). Run cost ₹84. Carry cap 12. Activation threshold 14 (**not validated**). Mess stipend ₹8. Doorstep cost ₹32. Variable cost ₹2.0 per meal; tracking ₹0.5; refund processing ₹5. Holds: minimum 3 days, maximum 21 (45 for institution-declared breaks), 2 per pass, 48 hours' notice. Cooling-off 24 hours. Cutoffs: breakfast previous day 21:00, lunch 08:00, dinner 14:00. Forecast window 24 hours. Settlement T+2. Fault termination at 3 faults per pass. Goodwill restores 2 per student per 90 days. Minimum consumption charge 0.

## 2. Passes and credits

- 2.1 One pass = one kitchen × one slot × N meals. One active pass per student per slot.
- 2.2 A same-kitchen, same-slot purchase is a **top-up**: a new lot on the same pass. Credits are used oldest lot first. Each lot keeps its own unit price and ladder.
- 2.3 At most one credit per slot per day. Validity is fixed; it is extended only by Holds and faults. No downgrade.
- 2.4 **Combined checkout.** One payment can buy breakfast, lunch and dinner passes with different kitchens, sizes and default ways of eating, a Lunch + Dinner preset (two passes, no discount) and recurring Health+ add-ons. Each pass keeps its own ledger, batches and settlements; the student sees one calendar, dashboard and payment summary. Payment is atomic per line: a pass that fails to create is refunded automatically.
- 2.5 Delivery fee and mess delivery fee are **price-locked** at purchase for the pass validity.

## 3. Meal states

`Planned → Forecast → Locked → Preparing → Dispatched → Delivered → Redeemed`, with `Skipped`, `Cancelled`, `Refunded` as exits. **Forecast** means within the forecast window and still non-binding. **Locked** means the cutoff has passed and the kitchen is committed. A skip before the cutoff reduces **planned** and **projected** quantities and **never** reduces locked production. Dine-in and pickup skip the Dispatched state. Redeemed has a type: OTP, QR, NO_SHOW (student did not come, meal counts as eaten), TIMEOUT (delivered, never confirmed).

A meal gets **either** credit restoration **or** a cash refund, never both. Duplicate commands cannot create duplicate credits, refunds or settlement lines: commands carry idempotency keys, and ledger, settlement, refund, fee-charge and coupon rows have unique keys.

## 4. Usage-based repricing (unused credits)

4.1 `t(n)` = smallest ladder plan with size ≥ n, else the largest. 4.2 `C(k, r) = k × unitPrice(t(k + r))`, capped at the amount paid. 4.3 Refund = `max(0, paid − C)`.

4.4 `k` includes meals eaten, Locked meals and no-shows. `r` is credits restored after provider or platform faults, **used only to select the tier** so a fault never pushes a student into a worse tier.

4.5 **Ladder validation** on entry (rejected otherwise): sizes strictly increasing; unit prices non-increasing; totals strictly increasing; `(s_i + 1) × u_(i+1) ≥ s_i × u_i` for each adjacent pair. This guarantees eating one more meal never lowers the charge. Property-tested over random valid ladders and every `k`, with and without fault restorations.

4.6 Worked example and table (30 at ₹73 = ₹2,190): 20 eaten → ₹1,540 charge, ₹650 refund. Full table in `docs/generated/economics-tables.md`. Fault case: `r = 3`, `k = 22` → 22 × ₹75 = ₹1,650, refund ₹540.

4.7 Multiple lots are repriced per lot using each lot's ladder.

4.8 Provider or platform termination (closure, suspension, 3 faults): unredeemed credits refunded **at lot unit price**, no repricing, no fee. Fault meal remedies: credit restored; add-ons, premium and delivery fee refunded; backup coupon funded by the party at fault. **No cancellation penalties.**

4.9 At expiry the student can take the refund, apply 100% of unredeemed lot value to a same-kitchen renewal, or take a one-time free 7-day grace extension. Renewal is never forced.

4.10 Accounting: purchase → deferred liability = paid. Each redemption → kitchen payable = lot price (+ premium) − fee; fee recognised on served meals. At close → true-up `T = C − Σ(lot prices of meals eaten)` ≥ 0 paid to the kitchen (fee at the same rate; first-plan cap applies), then refund `R`. Identity: `paid = eaten at lot price + T + R` (₹2,190 = ₹1,460 + ₹80 + ₹650). No breakage income. GMV = `C`. Refund processing cost ₹5 is expensed. Tax treatment [U].

4.11 Abuse guard for the zero-use case (minimum consumption charge 0): review accounts with more than 2 zero-use expiries in 90 days [A].

## 5. Conflicts: cooling-off, locked meals, holds, restoration

- 5.1 **Cooling-off** applies only within 24 hours of purchase **and** only if no meal is Locked or beyond and none has been eaten. Otherwise the usage-based rule applies with Locked meals counted as eaten.
- 5.2 A **Hold** never cancels Locked or Preparing meals. The hold window starts at the first meal whose cutoff is still in the future (and at least 48 hours away for planned holds; none for emergencies). Extension equals the days actually auto-skipped. Overlapping holds are rejected. Fault extensions do not use the hold allowance. Types: holiday (up to 21 days), institution-declared break (up to 45), exceptional.
- 5.3 Late fault restoration after expiry is refunded at full lot value as a supplementary, idempotent entry.
- 5.4 Skip and undo: a student's own skip can be undone until the cutoff; the add-ons come back with it.

## 6. Dietary safety

- 6.1 Student diet ∈ pure vegetarian (veg-only kitchen), vegetarian with dairy, eggetarian, non-vegetarian, vegan, Jain; plus allergens, exclusions, strict mode.
- 6.2 Meals and add-ons that do not fit are **not selectable**. Pure-veg kitchens cannot list egg items. Cold-chain items need the kitchen's attestation [U for time limits].
- 6.3 **Never auto-substitute an incompatible variant.** If a meal becomes unavailable: offer compatible alternatives (same kitchen and slot); obtain consent for any material substitution (different dish, ingredient or allergen list); refund unavailable premium upgrades; restore the credit where no suitable option exists (pre-cutoff: skip, credit kept; post-lock: cancel, restore, refund, backup coupon).
- 6.4 Standing consent: only a switch to the compatible **standard** thali. Anything else asks first. No response by the cutoff → skip with credit kept.
- 6.5 Below-minimum special meals use the same flow.
- 6.6 Add-ons: unavailable add-ons are removed and refunded, never swapped.
- 6.7 Profile changes re-check upcoming meals and raise the same flow.
- 6.8 Disclosure only: **no allergen-safety guarantee**.

## 7. Health+

Mess-provided, per meal or recurring, attached to a parent meal, and automatically following skip, reschedule, mode change, hold and cancellation. No health claims. Instamart is Phase 2 (read-only preview only).

## 8. Guest meals

Bought from another kitchen at its à-la-carte price (₹95 for a ₹75-base kitchen: base × 1.25 rounded up to ₹5, plus premium); blocked for a slot with a Locked anchor meal (the swap flow skips the anchor first, atomically); guest capacity pool per kitchen; 10% fee; a pass bought at that kitchen within 30 days makes the student Swiggy-acquired. No prepaid guest bundle. "Guest budget" is a cap with no charge until used. No promotions for competing Anchor plans during a pass (last 7 days excepted); browsing stays free.

## 9. Way of eating

Dine-in, pickup, mess delivery, Swiggy community delivery, doorstep (paid, cost plus). Switching to a cheaper way is free before the cutoff. Switching to delivery needs eligibility, capacity and the locked fee. Delivery plans are sold only in clusters in state Live.

## 10. Delivery economics

Classes (₹84 run, ₹10 fee, cap 12, floor 7): fee-only break-even needs `ceil(84 / 10) = 9` meals (run margin +₹6 at 9, +₹16 at 10, +₹36 at 12). Contribution-supported: 8 meals (margin −₹4, plus tech contribution ₹7.0 = +₹3.0). Reserve-funded: 7 meals (margin −₹14, plus ₹6.1 = −₹7.9, funded from the Delivery Variance Reserve). Provider-managed: ≤ 6 meals or by preference; the mess is paid ₹8 per meal, which leaves ₹2 per meal against the ₹10 fee.

Overflow above the carrying cap: the first 12 ride the run; overflow `m` goes to the cheapest of mess stipend (₹8 m), doorstep (₹32 m) or a second run (₹84, only when `m ≥ 9`). Larger clusters schedule staggered runs.

Fallback ladder (never an automatic pickup): consolidate with a nearby route → mess delivery → alternative scheduled route → platform-funded within the reserve cap (default 20% of the cluster's delivery-fee revenue per month, about ₹2 per meal). If impossible: credit restored, fee refunded, backup coupon (fault party funds). Pickup only with explicit acceptance and the fee refunded.

Cluster states: Not available, Waitlist (n of threshold), Live, Watch (below 80% of threshold: new sales pause, existing students keep the promise), Closed to new, Dormant (declared break).

**Probabilities for independent confirmations** (exact binomial): at 14 subscribers, P(fewer than 7) = 3.15% at a 70% confirmation rate and 0.24% at 80%. Earlier informal figures of 2.7% and 0.1% were wrong and were corrected. Full tables in the generated file.

**Correlated shocks.** Holidays, exams, festivals and breaks break independence. The shock table (normal 70% confirm for 70% of days, exams and festivals 50% for 20%, undeclared break 15% for 10%) shows: always running Swiggy gives ₹12.26, −₹14.03 and −₹54.37 per cluster-day, ₹0.34 weighted. The adaptive policy (Swiggy only at or above the floor, otherwise the mess delivers) gives ₹14.78, ₹2.92 and ₹4.14, ₹11.35 weighted. The decision log records that the original plan's −35.3 for an undeclared break under "always run" does not reproduce; the exact expectation is −54.37.

## 11. Share My Meal

Locked meal, community drop or pickup only, same drop point, before dispatch minus 30 minutes, recipient verified with diet and allergen check and acknowledgement, one transfer per meal, no money, no credit restoration, no settlement or route change, code reissued, add-ons travel. 4 given per month; non-subscribers receive at most 2 per month. Not in the core economics.

## 12. Attribution

Provider-owned: on the kitchen's roster before first Swiggy contact, or joined through the kitchen's invite, OTP-verified. Swiggy-acquired: first touch through Swiggy discovery. 90-day window, logged.

## 13. Settlement

T+2 for served meals and eligible Locked meals; true-ups two days after pass close. The locked-meal advance (50% at cutoff) is SIM only pending legal review [U]. A forecast advance is Phase 2. Never advance against non-binding plans.
