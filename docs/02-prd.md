# Swiggy MealPass: Product Requirements Document

> **Concept prototype. Not a live Swiggy product.** Commercial figures are illustrative pilot hypotheses, not Swiggy rates.
> Labels used throughout: **[V]** verified from a source (URL and access date in `09-verification-log.md`), **[U]** unverified, **[A]** assumption or configurable pilot hypothesis, **SIM** simulated in the prototype.
> Status: v2, approved build plan with refinements. Numbers in tables are generated from code in `docs/generated/economics-tables.md`.

## 1. Executive summary

MealPass is the subscription and operations layer for local messes, tiffin providers and home-style kitchens that already feed students. A student buys an **Anchor Pass** from one kitchen for one meal slot, plans the week, and can **skip any meal before its preparation cutoff without losing the credit**. Each meal can be eaten dine-in, picked up, delivered by the mess, or delivered in a Swiggy community run. A **Guest Meal** lets the student eat at another kitchen without touching their pass. **Health+** adds mess-provided nutrition items that follow the meal. Kitchens get a production forecast, prepaid commitments and T+2 settlement. Swiggy gets a recurring daily-meal habit in Tier-2 cities.

Unit economics are thin (about ₹18 to ₹52 contribution per subscriber-month before CAC and fixed cost [A]). The case rests on frequency, retention and Tier-2 supply, not per-meal profit. This is stated plainly in the business model.

## 2. Product vision

A student living in a PG eats consistently, flexibly and affordably from the mess they trust. The mess runs on predictable demand and transparent settlement. Swiggy earns a recurring relationship without owning kitchens.

## 3. Problem statement and hypotheses

The following are **hypotheses requiring primary research**, not findings.

| ID | Hypothesis |
| --- | --- |
| H1 | Students pay for meals they skip under fixed monthly mess plans |
| H2 | Mess discovery is fragmented (word of mouth, WhatsApp) |
| H3 | Mess owners lack next-day demand visibility and waste food |
| H4 | Mess owners manage payments, renewals and records by hand |
| H5 | Students want occasional variety without abandoning their mess |
| H6 | Delivery to PG clusters is viable if density is qualified before purchase |
| H7 | Students want to switch between dine-in, pickup and delivery meal by meal |
| H8 | A usage-based fee below incumbent restaurant commissions is acceptable to messes |

## 4. Market research (verified sources only)

| Source | Date | Finding | Label |
| --- | --- | --- | --- |
| TechCircle, "Swiggy shuts down home-cooked meals platform" | 25 Sep 2020 | Swiggy Daily launched in 2019 with ₹50 to ₹150 meals and no delivery cost, largely for hostel students and young professionals, and was shut down in 2020. Tinmen (Zomato-backed) ended in Dec 2019 | [V] |
| Entrackr, "Exclusive: Swiggy shuts down homestyle food ordering app Swiggy Daily" | Sep 2020 | Per anonymous sources: weak demand, never got decent traction, worsened by closure of offices and educational institutions. It offered swap, skip and pause | [V] (reasons are anonymous sourcing) |
| India Today citing Moneycontrol | 13 May 2024 | Daily relaunched inside the main app, targeting PGs, hostels and office-goers. **Current status unverified** | [V] / status [U] |
| NDTV Food | 2 May 2025 | Eternal said it is shutting Zomato Everyday and Quick, not seeing a path to profitability without hurting customer experience. Everyday ran in select Gurgaon areas only | [V] |
| Swiggy press release and Economic Times | 2025 (date not captured) | 99 Store: single meals ₹49 to ₹149, mostly ₹99, free delivery through "Eco Saver" which groups multiple orders; 175+ cities including Lucknow; student discounts on Swiggy One and One Lite; restaurant commissions 16% to 30% for incumbents vs 8% to 15% for Rapido's Ownly (per ET) | [V] |
| Swiggy MCP documentation | accessed during build | 4 servers, 62 tools; staging with seeded data; OAuth 2.1 PKCE; production invite-only | [V] |

**Not verified:** Kanpur prices, Swiggy Daily and 99 Store coverage near CSJMU, other tiffin marketplaces, FSSAI, GST, RBI and DPDP specifics. See `09-verification-log.md`.

**Lessons applied.** Subscription meals have failed twice at scale for reasons including weak demand and cost to serve. MealPass therefore (a) digitises existing messes instead of operating kitchens, (b) prefers provider delivery over rider cost, (c) sells delivery plans only where density is proven, (d) charges only per served meal, and (e) keeps skipping free but bounded by validity.

## 5. Primary research findings (placeholders)

No research results exist yet. Do not fill this in without data. Method and instruments are in `07-research-kit.md`.

| Topic | Result | n | Date | Source |
| --- | --- | --- | --- | --- |
| Current monthly food spend | [ ] | | | |
| Meals skipped per week | [ ] | | | |
| Price acceptance at ₹60 / 70 / 80 / 90 | [ ] | | | |
| Dine-in vs pickup vs delivery split | [ ] | | | |
| Pre-registrations per drop point | [ ] | | | |
| Provider acceptance of 4.5% per-meal fee | [ ] | | | |
| How messes collect payment today | [ ] | | | |
| Providers with delivery staff | [ ] | | | |

## 6. Personas (illustrative, not research)

- **Aarav**, 20, PG resident near Kalyanpur. Lunch from a mess, dinner varies. Watches every rupee.
- **Meera**, 19, vegan with a peanut allergy. Needs strict filtering and no surprises.
- **Mrs. Sharma**, runs a 60-subscriber mess. Collects monthly, low digital comfort, uses WhatsApp.
- **Rakesh**, PG owner with 40 beds. May bundle food in rent. Potential ally at a drop point.
- **Imran**, rider. Wants a predictable run, a carrying cap and paid waiting time.
- **City ops lead** at Swiggy. Wants clusters that run within the reserve.

## 7. Jobs to be done

1. When I leave early, I want to skip tomorrow's meal without losing it.
2. When I crave variety, I want one meal elsewhere without wasting my pass.
3. When I stay in, I want delivery for one day only.
4. As a mess owner, I want tomorrow's quantity today and payment without chasing.
5. As a Swiggy lead, I want delivery clusters that do not need surprise subsidies.

## 8. Value proposition

Student: pay for what you eat; skip freely before cutoff; choose how you eat each day; guest meals; safe dietary filtering. Kitchen: forecast, prepaid commitments, production lists, transparent T+2 settlement, no monthly fee. Swiggy: recurring daily meals, Tier-2 supply, reusable payments, rider and batching infrastructure.

## 9. Business objectives

Validate demand and willingness to pay. Prove delivery clusters run inside the reserve. Prove kitchens stay on-platform. Reach contribution-positive on provider-brought volume. Pilot gates in `01-business-model.md`.

## 10. Product scope

**In:** digital Anchor Passes, combined checkout, weekly plan, daily skip, holds, guest meals, mode switching, community delivery with eligibility and fallback, Health+ add-ons, dietary safety, production dashboard, settlement transparency, usage-based refunds. **Out:** Open Pass, paid Meal Rescue marketplace, AI meal planning, advanced demand forecasting, Instamart ordering, loyalty programmes, multi-kitchen credits, institutional subscriptions.

## 11. MVP and non-MVP

| Feature | Priority | In prototype |
| --- | --- | --- |
| Swiggy-native home entry | P0 | Yes |
| Discovery, compare, provider profile with weekly menu | P0 | Yes |
| Plan selection and combined checkout | P0 | Yes |
| Student dashboard and interactive weekly calendar | P0 | Yes |
| Skip with credit restoration | P0 | Yes |
| Health+ with cascade | P0 | Yes |
| Provider production dashboard | P0 | Yes |
| Community delivery batch dashboard | P0 | Yes |
| Synchronised state and Demo Studio, reset | P0 | Yes |
| Guest meals | P1 | Yes |
| Dine-in, pickup, delivery switching | P1 | Yes |
| Share My Meal | P1 (secondary) | Yes |
| Delivery tracking with QR and OTP | P1 | SIM |
| Settlement projections | P1 | Yes |
| Holiday hold | P1 | Yes |
| Refund calculator and expiry centre | P1 | Yes |
| Swiggy MCP with simulated fallback | P1 | Mock live-capable adapter |
| Instamart preview | P2 | Read-only search |
| Supabase adapter | P2 | SQL migration supplied, adapter not wired |
| AI meal planning, advanced forecasting | Roadmap only | No |

## 12. Roles and permissions

| Capability | Student | Kitchen staff | Rider | Ops | Admin |
| --- | --- | --- | --- | --- | --- |
| Buy and manage own pass | ✔ | | | | |
| Edit menu, capacity, add-ons | | ✔ (own) | | | |
| Mark meal or add-on unavailable | | ✔ (own) | | | |
| See own subscribers and production | | ✔ (own) | | ✔ (all) | ✔ |
| Run sheet and handover code | | ✔ (own delivery) | ✔ (assigned) | ✔ | |
| Earnings and settlements | | ✔ (own) | | ✔ | ✔ |
| Set cluster status | | | | ✔ | ✔ |
| Edit commercial assumptions | | | | | ✔ |
| Goodwill restore (capped) | | | | ✔ | ✔ |

In the prototype all roles are open for demonstration. In production, row-level security enforces the table above.

## 13. Functional requirements

IDs map to screens in section 27 and automated tests in `06-implementation-checklist.md`.

**Student**

| ID | Requirement |
| --- | --- |
| S-01 | Home entry for MealPass inside a Swiggy-style home. Location is a drop point in a cluster |
| S-02 | Discovery with filters for meal, way of eating and "matches my diet" |
| S-03 | Compare up to 3 kitchens |
| S-04 | Kitchen profile with 7-day menu, diet marks, ingredients, allergens, kitchen type disclosure, licence field [U], plans |
| S-05 | Plan builder: slot, size, days per week, default way of eating, default meal, Health+ |
| S-06 | Combined checkout: several passes, one payment, per-pass allocation lines |
| S-07 | Dashboard: Available, Planned, Confirmed, Eaten credits per pass, validity, skip room |
| S-08 | Interactive weekly calendar: rows are meal slots, tap to skip, edit, move, undo |
| S-09 | Skip before cutoff with a live preview of what changes. Undo until the cutoff |
| S-10 | Edit a meal: variant, way of eating, add-ons, move day. Incompatible options are disabled |
| S-11 | Holiday hold with preview |
| S-12 | Guest meal swap: skip the pass meal and book another kitchen atomically |
| S-13 | Health+: per-meal and recurring add-ons that follow the meal |
| S-14 | Tracking with QR (dine-in, pickup) or OTP (delivery). Handover is simulated |
| S-15 | Share My Meal to a verified PG-mate at the same drop point |
| S-16 | Credits and refunds: refund calculator, full table, cancellation preview, grace extension |
| S-17 | Backup meal through Swiggy Food (MCP) when a mess cannot serve |
| S-18 | Dietary profile with strict allergen mode and standing consent |

**Kitchen**

| ID | Requirement |
| --- | --- |
| P-01 | Production plan by day and slot: Planned, Forecast, Locked, projected quantity per meal and add-on |
| P-02 | Cutoff status: clear distinction between non-binding and binding production |
| P-03 | Projected earnings by day, pending (T+2), paid, fee detail |
| P-04 | Demand by way of eating; diet mix; special handling list (allergies, Jain, vegan) |
| P-05 | Mark a meal or add-on unavailable, with consent-based student flow |
| P-06 | Run sheet for own delivery with handover codes; fault remedy |
| P-07 | Subscribers with source (own customer vs Swiggy) and plan state |
| P-08 | Menu and capacity view with rolling 7-day menu rules |

**Operations**

| ID | Requirement |
| --- | --- |
| O-01 | Delivery groups with class, economics and probability of a small batch |
| O-02 | Cluster board with committed vs threshold and manual status |
| O-03 | Kitchen performance |
| O-04 | Unit economics computed from assumptions; scenarios; sensitivity |
| O-05 | Density scenarios: probability tables, correlated shocks, seeded Monte Carlo, threshold calculator |
| O-06 | Assumptions editor with validation and the illustrative label |
| O-07 | Demo clock, reset, activity feed, money in motion |

## 14. Non-functional requirements

Mobile-first; page interactions under 1 s on mid-range Android on 4G; skip effects visible in every window within 1 s; WCAG 2.1 AA targets with visible focus and reduced-motion support; every command idempotent; no secrets in the client; DPDP-aligned data minimisation (minors' consent [U]); audit log for every rule decision; English now, Hindi labels in the roadmap; prototype works offline with no Supabase and no MCP access.

## 15. Subscription business rules

- One Anchor Pass is one kitchen × one meal slot × N meals.
- Plans (illustrative ladder at ₹75 base [A]): 7 for 10 days at ₹81; 20 for 28 at ₹77; 24 for 32 at ₹76; 26 for 35 at ₹75; 30 for 40 at ₹73. Totals ₹567, ₹1,540, ₹1,824, ₹1,950, ₹2,190.
- Kitchens set prices inside platform guardrails; ladders are validated on entry (see rule 3.2 in `03-business-rules.md`).
- One active pass per student per slot. A second purchase from the **same kitchen and slot** is a top-up and merges as a new lot. Credits are used oldest lot first, each lot keeping its own price. A different kitchen for the same slot is rejected.
- At most one credit per slot per day. Validity is fixed. No downgrade.
- The pass price and delivery fee are **locked** at purchase for the whole validity.
- Combined checkout: breakfast, lunch and dinner passes together, with different kitchens, sizes and default ways of eating. Internally each pass keeps its own ledger and its own settlement. One payment, per-pass allocation lines. If one pass fails to create, that line is refunded automatically.

## 16. Meal credit rules

Credit buckets per pass: **Available**, **Planned** (Planned and Forecast meals), **Confirmed** (Locked through Delivered), **Eaten** (Redeemed). Skipped and Cancelled meals hold no credit.

| Event | Effect |
| --- | --- |
| Plan a meal | Available −1, Planned +1 |
| Skip before cutoff | Planned −1, Available +1 |
| Cutoff passes | Planned → Confirmed |
| Redeemed (OTP, QR, no-show, timeout) | Confirmed → Eaten |
| Provider or platform fault | Confirmed → Available (restored) |
| Validity ends | Unused credits are repriced and refunded |

## 17. Cancellation, expiry and refund rules

**Usage-based repricing replaces any flat fee.** Charge `C(k, r) = k × unitPrice(t(k + r))`, where `k` is meals eaten (including no-shows), `r` is credits restored after provider or platform faults (used only to choose the tier, so a fault never pushes the student into a worse tier), and `t(n)` is the smallest plan with size ≥ n, else the largest. Refund `= max(0, paid − C)`. Charge is capped at what was paid.

Ladder validation (rejected on entry otherwise): sizes strictly increasing; unit prices non-increasing; totals strictly increasing; `(s_i + 1) × u_(i+1) ≥ s_i × u_i` at each tier boundary. This guarantees that eating one more meal never lowers the charge. It is property-tested.

Worked example: 30 at ₹73 = ₹2,190, 20 eaten, the 20-plan costs ₹77: charge ₹1,540, refund ₹650. Fault example: r = 3, k = 22 gives 22 × ₹75 = ₹1,650, refund ₹540.

| Scenario | Rule |
| --- | --- |
| Skip before cutoff | Credit kept, no charge, add-ons cancelled |
| Skip after cutoff | Meal consumed. Share My Meal if eligible |
| Cooling-off (24 h) | Full refund only if no meal is Locked or beyond. Otherwise the usage-based rule, with Locked meals counted as eaten |
| Student cancellation, expiry | Usage-based rule per lot |
| Institution-declared break beyond the hold cap | Usage-based rule (no extra fee) |
| Provider or platform fault on a meal | Credit restored, add-ons, premium and delivery fee refunded, backup coupon funded by the party at fault. No penalty |
| Repeated faults (3 per pass) or provider closure | Pass terminates. Unredeemed credits refunded **at lot unit price**, no repricing, no fee |
| Late fault restoration after expiry | Refunded at full lot value as a supplementary entry (idempotent) |
| Premium upgrade | Charged at lock. Refunded if the meal is cancelled for fault or the upgrade becomes unavailable |
| Failed delivery, student absent | Meal consumed. Delivery fee kept |
| Missed delivery, provider or rider fault | Credit restored, fee refunded, backup coupon |
| Zero-use pass | Full refund (minimum consumption charge is configurable, default 0). Abuse guard: review accounts with more than 2 zero-use expiries in 90 days [A] |

At expiry the student can take the refund, apply 100% of the unredeemed lot value to a same-kitchen renewal, or take a one-time free 7-day grace extension. **Renewal is never forced.**

## 18. Provider commitment rules

A Locked meal must be produced. Three fault cancellations on one pass terminate it. A kitchen may not change a student's price mid-pass. Menu changes after publication trigger the consent flow, not a silent swap. A kitchen with delivery staff is expected to serve as the fallback for small Swiggy batches. Kitchens must hold valid FSSAI registration or licence [U].

## 19. Meal scheduling logic

Cutoffs (configurable [A]): breakfast previous day 9:00 PM; lunch same day 8:00 AM; dinner same day 2:00 PM.

State per meal: **Planned** → **Forecast** (within 24 hours of cutoff, still non-binding) → **Locked** (cutoff passed, binding) → **Preparing** → **Dispatched** → **Delivered** → **Redeemed**; branches **Skipped** (before cutoff, by student or hold), **Cancelled** (provider or platform fault, credit restored), **Refunded** (money returned).

The weekly plan is a non-binding forecast. It follows the student's pattern by default (opt-out) and each meal binds only at its own cutoff. Menus are a rolling 7-day publish; if late, last week's template is used and students can skip free. Specials have a minimum quantity: below it at cutoff minus 2 hours, affected students go through the consent flow. Reschedule moves a meal to another day in the same pass if both cutoffs are in the future and the kitchen has capacity.

## 20. Kitchen capacity management

Capacity per slot with a separate guest capacity. Subscribers have priority. Production shows Planned, Forecast, Locked and projected quantity per meal and add-on. "Projected" is Planned plus Locked, not a prediction. Any statistical forecast is out of scope and is roadmap.

## 21. Delivery batching logic

Eligibility is set **before purchase**. A kitchen × cluster × slot offer has a state: **Not available**, **Waitlist** (n of threshold), **Live**, **Watch** (below 80% of threshold), **Closed to new sales**, **Dormant** (declared break). Delivery plans are sold only when Live.

The activation threshold is a **configurable pilot default (14), not validated**. The calculator derives suggestions from run cost, fee, confirmation rate, carrying cap, tolerated shortfall and the risk of a small batch. At ₹84 per run, ₹10 fee, 70% confirmation, ₹2 tolerance and a 5% small-batch risk limit it suggests 14. At other inputs it moves (see generated tables).

Cost-recovery classes (kept distinct on purpose):

| Class | Rule at ₹84 per run, ₹10 fee, cap 12 | Who pays |
| --- | --- | --- |
| Fee-only break-even | 9 or more meals. Fees ≥ run cost | Delivery fees |
| Contribution-supported | 8 meals. Fees short by ₹4, covered by tech contribution | Tech contribution |
| Reserve-funded | 7 meals. Net negative | Delivery Variance Reserve |
| Provider-managed | 6 or fewer, or when preferred. The mess delivers for a ₹8 per meal stipend | Fees minus stipend |

**Carrying cap and overflow.** First 12 meals on the run. Overflow of `m` meals goes to the cheapest of mess stipend (₹8 × m), doorstep (₹32 × m) or a second run (₹84, only if `m` ≥ the fee-only size). Large clusters schedule staggered runs of 12.

**Fallback ladder.** Delivery is never automatically turned into pickup. Order: consolidate with a nearby route; provider-managed delivery; alternative scheduled Swiggy route; platform-funded delivery inside the Delivery Variance Reserve (default cap 20% of that cluster's delivery-fee revenue per month, about ₹2 per meal on average). If delivery is impossible: credit restored, delivery fee refunded, backup coupon funded by the party at fault. Pickup only with the student's explicit acceptance, with the fee refunded.

**Students never see a surprise charge.** The fee is locked at purchase and charged per delivered meal; it does not rise when others skip.

**Correlated demand.** Holidays, exams, festivals and breaks move everyone together, so independence is a poor model. The prototype shows probability tables for independent confirmations (P(n < 7) at 14 subscribers is 3.15% at a 70% confirmation rate and 0.24% at 80%), correlated-shock expectations and a seeded Monte Carlo. Always running a Swiggy run through an undeclared break is deeply negative; the adaptive policy (run only at or above the floor, otherwise the mess delivers) stays positive.

**Rider protections.** Carry cap 12; 10 minutes of free pickup wait then paid waiting; minimum payout per run even if the handover fails; single-kitchen runs in the MVP; insulated, sealed, labelled bags.

## 22. Payment and settlement workflows

1. The student pays through Swiggy payments (simulated) and the pass is created; the prepayment is a **liability**, not revenue.
2. Each served meal creates a settlement line: gross (lot unit price plus premium), fee, net, and a payable date two days later. Add-ons and mess delivery fees create their own lines.
3. Fees are recognised when meals are served. GMV is the consumption charge, not the prepayment.
4. At pass close a **true-up** `T = C − Σ(lot prices of meals eaten)` ≥ 0 is paid to the kitchen (net of fee at the same rate; the first-plan cap applies). Then the refund `R` is returned. Check: `paid = eaten at lot price + T + R`. Example: ₹2,190 = ₹1,460 + ₹80 + ₹650.
5. No breakage income and no split of expired value.
6. Settlement default is **T+2** for served and eligible locked meals. A 50% locked-meal advance at cutoff is **SIM only**, pending legal review [U]. A forecast-based advance is Phase 2. Advances are never made against non-binding plans.
7. Refund processing cost (₹5) is expensed. Tax treatment [U].

Fee schedule (illustrative [A]): own subscribers 4.5% per served meal (minimum ₹2.5); Swiggy-acquired first plan 12% per served meal until a ₹200 per-subscriber cap (replaces the base fee for that plan); renewals revert to the base fee; guest meals 10%; add-ons 4.5%; the student pays the ₹10 community delivery fee to Swiggy; mess delivery fees belong to the mess. No monthly fee and no setup fee.

Attribution: provider-owned if the student is on the kitchen's roster before first Swiggy contact or joins through the kitchen's invite with OTP; Swiggy-acquired if the first touch is Swiggy discovery; 90-day window; logged. A guest-meal buyer who buys a pass at that kitchen within 30 days counts as Swiggy-acquired. During a pass, Swiggy does not push promotions for competing Anchor plans (last 7 days excepted). Students can always browse any kitchen.

## 23. Dietary safety requirements

Diets: pure vegetarian (veg-only kitchen), vegetarian with dairy, eggetarian, non-vegetarian, vegan, Jain. Plus allergens, exclusions and a strict mode that also blocks "may contain".

- Incompatible meals and add-ons are not selectable.
- **Never auto-substitute an incompatible variant.** If a meal becomes unavailable: offer compatible alternatives; ask consent for any material substitution; refund unavailable premium upgrades; restore the credit where no suitable option exists (pre-cutoff: skip with credit kept; post-lock: cancel, restore, refund, coupon).
- Standing consent covers only a switch to the compatible **standard** thali. Anything else asks first. If the student does not respond by the cutoff, the meal is skipped with the credit kept.
- Health+ items follow the same checks. Unavailable add-ons are removed and refunded, never swapped.
- Pure-veg kitchens cannot list egg items. Mixed kitchens carry a prominent disclosure.
- Diet profile changes re-check upcoming meals and raise the same flow.
- Share My Meal checks the recipient's profile for the meal and its add-ons and requires an acknowledgement when allergens are present.
- Labels carry student name, diet, allergens and code. Wording is disclosure only: **MealPass does not guarantee allergen-free preparation.**
- Temperature-sensitive items (milk, curd, eggs, sprouts, paneer) need the kitchen's cold-handling attestation. Time and temperature limits [U], to be verified against FSSAI guidance.

## 24. Health+ fulfilment model

Mess-provided items from the same kitchen (banana, seasonal fruit, curd, milk, boiled eggs, sprouts, paneer, dry fruits, roasted chana), per meal or recurring. They travel in the same bag, so there is no extra trip. They follow skip, reschedule, mode change, hold and cancellation automatically. The kitchen sets the price; Swiggy takes 4.5%. No health claims. Instamart is Phase 2: the prototype shows a read-only product search only, since the MCP tools offer no scheduling or consolidated delivery.

## 25. Share My Meal (secondary)

A confirmed meal at a community drop or pickup can be handed to a verified student at the same drop point before dispatch minus 30 minutes. One transfer per meal. No money, no credit restoration, no route change, no settlement change. Their code replaces yours; add-ons travel. Limits: 4 given per month; 2 received per month for non-subscribers. The value is community and a free trial meal for a PG-mate, which is an acquisition hypothesis to test. It is not part of the economics.

## 26. User journeys

```mermaid
flowchart LR
  A[Discover and compare] --> B[Plan builder: slot, size, days, way of eating]
  B --> C[Combined checkout, one payment]
  C --> D[Weekly plan fills in automatically]
  D --> E{Before the cutoff?}
  E -- skip, edit, move --> F[Credit stays Available]
  E -- no change --> G[Locked at cutoff]
  G --> H[Prepared and handed over by dine-in, pickup or delivery]
  H --> I[Redeemed. Kitchen settled T+2]
  F --> D
```

```mermaid
flowchart TB
  S[Student taps Skip] --> V{Cutoff passed?}
  V -- no --> M[Meal Skipped, add-ons Cancelled, ledger SKIP]
  M --> A1[Student: Available +1, Planned -1]
  M --> A2[Kitchen: planned qty -1, add-on prep -1, locked unchanged]
  M --> A3[Batch: projected -1, class re-evaluated]
  M --> A4[Provider earnings projection falls]
  M --> A5[Ops: meals tomorrow -1, skipped +1]
  V -- yes --> R[Rejected: confirmed. Share My Meal if eligible]
```

## 27. Screen specifications

**Student (mobile-first)**

| Screen | Route | Key behaviour |
| --- | --- | --- |
| Swiggy home | `/` | Service tiles with MealPass highlighted; hero; today and tomorrow; kitchens near me; profile switcher |
| MealPass dashboard | `/mealpass` | Pass cards with credit buckets, validity, skip room, delivery status; Today; Tomorrow; community batch; shortcuts |
| Discover | `/mealpass/discover` | Meal, way-of-eating and diet filters; kitchen cards with eligibility; compare bar |
| Compare | `/mealpass/compare` | Up to 3 kitchens, side by side |
| Kitchen profile | `/mealpass/provider/[id]` | Weekly menu with ingredients and allergens; plans; kitchen info and disclosure |
| Plan builder | `/mealpass/plan` | Size, days, way of eating (with fees and eligibility), default meal, Health+ |
| Checkout | `/mealpass/checkout` | Lines, payment summary, delivery estimate (not charged), guest budget, simulated UPI |
| Weekly calendar | `/mealpass/calendar` | Week grid with meal rows; day detail; skip, edit, undo, share |
| Skip sheet | sheet | Before and after for credits, kitchen quantity, add-on prep, batch |
| Edit sheet | sheet | Meal, way of eating, Health+, move day |
| Health+ | `/mealpass/healthplus` | Recurring add-ons with diet and cold-chain checks; Instamart preview |
| Guest meal | `/mealpass/guest` | Kitchens with guest spots, meals, price, way of eating |
| Holiday hold | `/mealpass/hold` | Type, dates, preview of paused meals and extension |
| Credits and refunds | `/mealpass/credits` | Buckets, refund calculator, table, cancel preview, grace |
| Track | `/mealpass/track` | Steps, code or QR, simulated handover |
| Share | sheet / `/mealpass/share` | Recipient list with diet checks and acknowledgement |
| Backup meal | `/mealpass/backup` | MCP: addresses, search, cart, UPI, tracking |
| Account | `/mealpass/profile` | Diet, allergies, strict mode, standing consent, reset |

**Kitchen** `/provider`: Production, Delivery, Subscribers, Menu and capacity, Earnings. **Operations** `/ops`: Overview, Delivery batches, Clusters, Kitchen performance, Unit economics, Density scenarios, Assumptions. **Demo Studio** `/studio`: phone, kitchen and operations side by side with clock, reset and the scripted skip.

## 28. User stories

1. As a student, I skip tomorrow's lunch before 8 AM and keep the credit.
2. As a student, I see exactly what my skip changes before I confirm.
3. As a student, I buy lunch from one mess and dinner from another in one payment.
4. As a student, I switch one meal to dine-in for free before the cutoff.
5. As a student, I buy a guest meal and my pass credit stays safe.
6. As a student with an allergy, I cannot select a meal or add-on that conflicts with it.
7. As a student, I see my refund before I cancel.
8. As a student, I declare a trip and my pass extends by the days I miss.
9. As a kitchen, I see tomorrow's quantity by meal and add-on, and which part is binding.
10. As a kitchen, my projected earnings update the moment a student skips.
11. As a kitchen, I mark a meal unavailable and students get compatible options, not a silent swap.
12. As Swiggy ops, I see which clusters are below threshold and how each batch is funded.

## 29. Acceptance criteria

Automated in `tests/*.test.ts` (Vitest) and `e2e/*.spec.ts` (Playwright).

| ID | Criterion | Automated in |
| --- | --- | --- |
| AC-1 | Skipping tomorrow's lunch (banana add-on, Forecast status): meal Skipped; banana Cancelled; student Available +1 and Planned −1; kitchen planned and variant quantity −1; banana prep −1; **locked production unchanged**; batch projected −1; provider projected earnings fall; ops skipped +1 and meals −1. Repeat or double click changes nothing more, one SKIP ledger entry | `engine.test.ts`, `studio.spec.ts` |
| AC-2 | After the cutoff the skip is rejected, and Share My Meal is offered if eligible | `engine.test.ts` |
| AC-3 | Usage-based refund examples, table, monotonic and non-negative for random valid ladders; invalid ladders rejected | `ladder.test.ts` (property tests) |
| AC-4 | Fault remedies; fault termination refunds at lot value | `engine.test.ts` |
| AC-5 | Cooling-off blocked once any meal is Locked | `engine.test.ts` |
| AC-6 | Hold limits; a hold never cancels Locked meals; extension equals auto-skipped days | `engine.test.ts` |
| AC-7 | Combined checkout: lunch 26 at ₹75 (kitchen A, delivery) plus dinner 20 at ₹77 (kitchen B, dine-in) = ₹3,490, two ledgers, separate settlements, one calendar | `engine.test.ts`, `p1-flows.spec.ts` |
| AC-8 | Expiry refund by formula; paid = eaten + true-up + refund | `engine.test.ts` |
| AC-9 | Incompatible meals never selected or substituted; material substitution needs consent; no compatible option restores credit | `engine.test.ts` |
| AC-10 | Health+ follows the same safeguards and cascades | `engine.test.ts` |
| AC-11 | Guest meal blocked for a locked slot, allowed after a skip; swap is atomic | `engine.test.ts` |
| AC-12 | Mode switching: cheaper is free; delivery needs eligibility; not after cutoff | `engine.test.ts` |
| AC-13 | Delivery classes at 6, 7, 8, 9 meals; overflow beyond 12 | `delivery.test.ts` |
| AC-14 | P(n<7 \| 14, 70%) = 3.15% and P(n<7 \| 14, 80%) = 0.24% | `delivery.test.ts` |
| AC-15 | Delivery plan blocked unless the cluster is Live; fee price-lock holds | `engine.test.ts` |
| AC-16 | Duplicate commands create no duplicate credit, refund or settlement | `engine.test.ts` |
| AC-17 | Settlement reconciles | `engine.test.ts` |
| AC-18 | Share My Meal rules and diet check | `engine.test.ts` |
| AC-19 | Reset restores the seed and clock | `engine.test.ts`, `studio.spec.ts` |
| AC-20 | MCP chip and fallback; no real orders; documented shapes | `mcp.test.ts`, `p1-flows.spec.ts` |
| AC-21 | Changing configuration recalculates outputs and keeps the illustrative label | `delivery.test.ts`, `dashboards.spec.ts` |

## 30. Edge cases and failure handling

| Case | Handling |
| --- | --- |
| Skip and cutoff at the same instant | Server time decides. The command is idempotent |
| Offline or double tap | Same idempotency key replays the first result |
| Menu not published | Last week's template, flagged, free skip |
| Meal below minimum quantity | Consent flow for affected students |
| Capacity full on reschedule | Rejected with a clear reason |
| Cluster drops below threshold | Watch: new sales pause, existing commitments honoured |
| Small batch | Fallback ladder, never an automatic pickup |
| Provider closes unexpectedly | Fault remedies, termination at 3 faults |
| Payment succeeds but a pass fails | That line is refunded automatically |
| Same student, two devices | Last command wins, state-based guards stop double effects |
| Hold overlaps or is too short or long | Rejected |
| Holiday in progress | Hold never cancels Locked or Preparing meals; fault extensions do not use hold allowance |
| Wrong diet delivered | Full restore, escalation |

## 31. Notification matrix

| Event | Student | Kitchen | Ops |
| --- | --- | --- | --- |
| Cutoff in 2 hours | ✔ | | |
| Meal skipped | | ✔ (quantity) | |
| Meal confirmed | ✔ | ✔ | |
| Dispatched, delivered | ✔ | | |
| Fallback applied | ✔ | ✔ | ✔ |
| Meal unavailable (consent needed) | ✔ | | |
| Fault cancellation | ✔ | | ✔ |
| Hold declared | ✔ | ✔ | |
| Expiry in 7 and 2 days | ✔ | | |
| Settlement payable | | ✔ | |
| Cluster Live | ✔ | ✔ | ✔ |
| Share request | ✔ | | |

## 32. Database entities and relationships

```mermaid
erDiagram
  STUDENT ||--o{ PASS : buys
  PROVIDER ||--o{ PASS : serves
  CHECKOUT_GROUP ||--o{ PASS : pays_for
  PASS ||--o{ LOT : has
  PASS ||--o{ LEDGER_ENTRY : records
  PASS ||--o{ MEAL : schedules
  PASS ||--o{ HOLD : has
  MEAL ||--o{ ADDON_INSTANCE : includes
  MEAL ||--o| SETTLEMENT_LINE : generates
  MEAL ||--o| SHARE_TRANSFER : may_have
  MEAL ||--o| FEE_CHARGE : may_have
  CLUSTER ||--o{ CLUSTER_OFFER : offers
  PROVIDER ||--o{ CLUSTER_OFFER : in
  PROVIDER ||--o{ VARIANT : serves
  PROVIDER ||--o{ ADDON : sells
  STUDENT ||--o{ GUEST_ORDER : places
  PASS ||--o{ REFUND : may_get
```

Source of truth for types is `src/domain/types.ts`; the relational form is `supabase/migrations/0001_init.sql`. Idempotency is enforced by unique keys on ledger, settlement, refund, fee-charge and coupon rows.

## 33. State machines

Meal: `planned → forecast → locked → preparing → dispatched → delivered → redeemed`; `planned/forecast → skipped`; `locked…dispatched → cancelled (fault, credit restored)`; `→ refunded`.

Pass: `active → expired | cancelled | terminated_fault`. Offer: `waitlist → live ⇄ watch → closed_to_new`, plus `dormant`. Share: `requested → completed | declined | expired`. Substitution: `pending → accepted | declined | auto_skipped`, or `auto_switched` under standing consent.

## 34. High-level technical architecture

```mermaid
flowchart TB
  subgraph Browser
    ST[Student phone UI] --- STORE
    PR[Kitchen dashboard] --- STORE
    OP[Ops dashboard] --- STORE
    STORE[(Shared store: zustand + localStorage + BroadcastChannel)]
  end
  STORE --> DOM[Pure domain engine: commands, selectors, rules]
  DOM --> MCP[MCP client: mock adapter or live proxy]
  MCP --> API[/api/mcp server proxy/]
  API --> SW[Swiggy MCP: food, instamart]
  DOM -. later .-> SB[(Supabase adapter and SQL)]
```

All business logic is pure TypeScript in `src/domain` behind a command interface. The default store is local so the demo never needs credentials. The same commands map to Postgres functions in the Supabase phase.

## 35. Swiggy MCP integration plan

Verified from the official documentation: 4 servers (Food 20 tools, Instamart 16, Dineout 11, Scenes 15), staging at `mcp-staging.swiggy.com` with seeded data and no real orders, OAuth 2.1 with PKCE and Dynamic Client Registration, production by invitation after a working staging integration. Tools used (parameters read from each reference page): `get_addresses`, `search_menu`, `update_food_cart`, `get_food_cart`, `place_food_order`, `check_payment_status`, `confirm_order`, `track_food_order` (Food), `search_products` (Instamart, read-only).

| Capability | Status |
| --- | --- |
| Saved addresses, search, cart, payment status, tracking, Instamart search | Mock adapter in the documented shapes; live through the `/api/mcp` proxy when an access token is configured. **Live path not exercised against the real service [U]** |
| Subscriptions, credits, planning, batching, eligibility, settlement, QR, Share My Meal, backup credit | Our own backend or simulated. **No MCP tools exist for these** |

Rules followed: UPI `PENDING_PAYMENT` is never presented as placed; `place_food_order` needs explicit confirmation; no blind retries; cancellation only in the Swiggy app; the exact "Powered by Swiggy" and "Powered by Instamart" badges appear with MCP-backed results; no "official app" claim; a chip on every MCP screen says Live or Mock. Real orders are blocked in the proxy unless staging or an explicit flag is set. The older README note ("third-party apps not permitted", "COD only") conflicts with the newer builders documentation; recorded in the verification log.

## 36. Analytics events

`app_open, provider_viewed, compare_used, plan_selected, checkout_started, pass_purchased, meal_planned, meal_skipped, meal_unskipped, meal_rescheduled, meal_locked, meal_redeemed, hold_declared, guest_meal_ordered, mode_changed, addon_attached, addon_cascaded, cluster_waitlisted, cluster_live, batch_formed, fallback_applied, share_meal_sent, share_meal_accepted, backup_meal_started, refund_issued, complaint_opened, settlement_projected, settlement_paid`. The prototype records an activity feed from the domain; production would emit these to an event pipeline.

## 37. Business model and unit economics

See `01-business-model.md` and `04-unit-economics.md`. Generated numbers: `docs/generated/economics-tables.md`.

## 38. Security and fraud prevention

Row-level security by role; phone OTP login with rate limits; college verification; redemption proof by code or QR before any settlement; roster uploads verified per student by OTP; pattern detection for hold abuse, duplicate accounts, collusion and referral abuse; idempotency keys on every command; secrets only in environment variables; no personal data in logs. In the prototype all of this is described, not implemented, except idempotency and the MCP proxy's tool allowlist and order guard.

## 39. Regulatory considerations (all [U] until verified)

FSSAI licensing and e-commerce obligations; GST on restaurant service supplied through an e-commerce operator and on Swiggy's fees; RBI payment aggregator and prepaid-instrument rules (credits are kept kitchen-specific and there is no cash-value wallet to avoid multi-kitchen prepaid-instrument questions); Consumer Protection (E-Commerce) Rules 2020; DPDP Act 2023 including minors; labour codes for riders; Swiggy MCP terms (read: attribution, no hiding the Swiggy brand, no competitive intelligence). None of these is verified yet. Search engines were blocked during the build; verification is tracked in `09-verification-log.md`.

## 40. Pilot implementation plan

Phase 0 (concurrent with build): validation per `07-research-kit.md`. Phase 1: about 8 weeks, 8 to 10 kitchens, 2 to 3 clusters, 300 to 400 passes [A]. Gates [A]: plan-to-confirm at least 0.7; fallback on at most 10% of cluster-days; delivery shortfall at most ₹2 per delivered meal; kitchen retention at least 80% at week 8; skip-related complaints falling. Phase 2: more clusters, locked-meal advance, loyalty.

## 41. Estimated costs

About ₹3.1 lakh plus about ₹0.5 lakh of recoverable float for a 12-week pilot [A]: field onboarding ₹1.5 L, acquisition ₹0.33 L, delivery shortfall reserve ₹0.3 L, tooling ₹0.25 L, support and audits ₹0.3 L, 15% contingency. The pilot does not pay for itself; it buys evidence.

## 42. Success metrics

North star: weekly redeemed meals. Student: plan-to-confirm, skip rate, renewal, guest share, Health+ attach. Kitchen: retention, fulfilment, projected vs actual settlement. Delivery: activation time, meals per run, fallback rate, shortfall per meal. Swiggy: contribution per subscriber-month, CAC, LTV to CAC, reserve use.

## 43. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Students will not pay a premium | Price test before more build; kitchens set price; dine-in at base price |
| Density never reaches threshold | Provider delivery first; offers gate sales; threshold is a calculator output |
| Kitchens leave after onboarding | Low usage-based fee; tools they cannot easily replicate; poaching protection |
| Swiggy-acquired CAC unrecovered | One-time first-plan fee with cap; CAC cap; review gate |
| Food-safety or allergen incident | Strict filtering, disclosure, labels, no guarantees, incident protocol |
| Semester cliff | Holds, institution-break rules, renewals |
| Fraud | Redemption proof, roster OTP, idempotency |
| Regulatory | Early legal and CA review; kitchen-specific credits |
| Provider cash flow | T+2 default; opt-in locked-meal advance after legal review |

## 44. Product roadmap

Now: prototype and pilot design. Next: locked-meal advance, Instamart ordering, kitchen loyalty, more clusters, Supabase. Later: Open Pass, institutional subscriptions, **AI meal planning and advanced demand forecasting (roadmap only, not in the prototype)**.

## 45. Open questions and assumptions

All commercial figures are illustrative [A]. Open: Swiggy's actual cost of a scheduled run in Kanpur; whether Swiggy Daily operates near CSJMU; how messes collect today; taxes; payment-instrument classification; MCP production access timeline. See `08-assumptions-register.md`.
