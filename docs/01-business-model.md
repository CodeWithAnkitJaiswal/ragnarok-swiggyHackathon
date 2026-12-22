# Business model (Stage 2, finalised with approved refinements)

> **Concept prototype. Not a live Swiggy product.** Commercial figures are illustrative pilot hypotheses, not Swiggy rates. Labels: **[V]** verified, **[U]** unverified, **[A]** assumption or configurable pilot hypothesis.

## Positioning

**Swiggy MealPass is the subscription and operations layer for local messes and tiffin kitchens.** Students get a flexible, skip-friendly meal plan from the mess they trust, with dine-in, pickup or delivery. Kitchens get digital subscriptions, production planning and transparent settlement. Swiggy gets a daily-meal habit in Tier-2 cities.

It is a hybrid of two framings: a campus extension of what Swiggy Daily tried (reusing Swiggy payments, riders and batching) and a digitisation programme for existing offline messes. It does not own kitchens.

## Five priorities

1. Student affordability. 2. Provider loyalty and predictable demand. 3. Flexible meal consumption. 4. Sustainable delivery economics. 5. Recurring revenue and engagement for Swiggy.

| Feature | Affordability | Kitchen loyalty | Flexibility | Delivery economics | Swiggy recurring value |
| --- | --- | --- | --- | --- | --- |
| Anchor Pass with daily skip | + | ++ | + | 0 | ++ |
| Guest meals | 0 | − (mitigated by validity and visibility) | ++ | 0 | + |
| Way-of-eating switching | ++ | + | ++ | + (moves meals to dine-in and pickup) | 0 |
| Swiggy community delivery | + | 0 | 0 | −/+ (depends on density) | + |
| Health+ | − (optional) | + | 0 | 0 | + |
| Share My Meal | 0 | 0 | + | 0 | + (acquisition hypothesis) |

## Segments

Students in PGs, rented rooms and shared flats who rely on a mess or tiffin (primary); students without a reliable mess; established messes with 30 to 150 subscribers; home-style kitchens with 10 to 30; PG owners as channel and drop-point partners; riders. Future: coaching students and working professionals.

## Business Model Canvas

| Block | Content |
| --- | --- |
| Customer segments | Students; kitchens; PG owners (channel) |
| Value propositions | Pay for what you eat; skip freely before cutoff; dine-in, pickup or delivery per meal; guest meals; production forecast for kitchens |
| Channels | Swiggy app, kitchen invite links and QR, campus ambassadors, PG owners |
| Relationships | Kitchen owns the customer relationship. Swiggy owns payments, trust and support |
| Revenue | Per-served-meal fee; first-plan acquisition fee; guest-meal fee; community delivery fee; add-on fee |
| Key resources | Rider network, payments, ratings, brand, the MealPass ledger |
| Key activities | Onboarding kitchens, production planning, cluster qualification, settlement |
| Key partners | Messes, PG owners, riders, a licensed payment partner [U] |
| Costs | Payments, support, refunds, delivery shortfall reserve, field onboarding |

## Subscription structure

One Anchor Pass is one kitchen × one slot × N meals. Validity is fixed per plan (illustrative [A], base ₹75):

| Plan | Validity | Unit price | Total | Spare days to skip |
| --- | --- | --- | --- | --- |
| 7 (trial) | 10 days | ₹81 | ₹567 | 3 |
| 20 | 28 days | ₹77 | ₹1,540 | 8 |
| 24 | 32 days | ₹76 | ₹1,824 | 8 |
| 26 | 35 days | ₹75 | ₹1,950 | 9 |
| 30 | 40 days | ₹73 | ₹2,190 | 10 |

**Does fixed validity protect kitchens without extra skip caps?** Yes for ordinary behaviour. Validity already bounds skipping: spare days are 25% to 43% of the window and nothing extends silently. Three supporting rules close the gaps: at most one credit per slot per day (no cramming at the end), usage-based repricing at expiry (no discount arbitrage), and a separate Holiday Hold for declared breaks. Remaining risk: a student who systematically skips to eat guest meals leaves unused credits; the repricing then charges what they ate at the right tier and refunds the rest, and the kitchen is paid the true-up. 24 and 26 differ by two meals and may not be distinct segments; the survey decides.

**Flexibility without wallet risk.** Guest meals are separate orders at the other kitchen's own price. No prepaid guest bundle, no multi-kitchen credits. A "guest budget" at checkout is only a cap.

## Pricing and affordability

Kitchens set prices inside guardrails (the ladder must be valid). Dine-in and pickup carry no delivery fee. For a 26-meal plan at ₹75: ₹1,950 for dine-in or pickup, about ₹2,210 with community delivery if every meal is delivered. Swiggy's 99 Store sells restaurant dishes at ₹99 with free delivery through Eco Saver [V], which would be ₹2,574 for 26 meals. MealPass is cheaper on these numbers, but ₹75 is a placeholder until the price test.

## Provider economics

Fees (illustrative [A]; **not** Swiggy rates): own subscribers 4.5% per served meal (min ₹2.5), first 30 days free; Swiggy-acquired first plan 12% per served meal until ₹200 per student; renewals revert to the base fee; guest meals 10%; add-ons 4.5%. No monthly or setup fee. For context, incumbents are reported at 16% to 30% commission and a new entrant at 8% to 15% [V, Economic Times].

Pricing model comparison (26-meal plans, ₹2 variable cost per meal). Usage-based is the only model that covers cost at every provider size:

| Provider size | Usage 4.5% (net) | Flat ₹999 (net) | ₹60 per subscriber (net) | Hybrid ₹499 + ₹1.5 per meal (net) |
| --- | --- | --- | --- | --- |
| 15 subscribers | ₹1,316 (+₹536) | ₹999 (+₹219) | ₹900 (+₹120) | ₹1,084 (+₹304) |
| 50 subscribers | ₹4,388 (+₹1,788) | ₹999 (**−₹1,601**) | ₹3,000 (+₹400) | ₹2,449 (−₹151) |
| 150 subscribers | ₹13,163 (+₹5,363) | ₹999 (**−₹6,801**) | ₹9,000 (+₹1,200) | ₹6,349 (−₹1,451) |

**Do providers get enough to digitise and stay?** Only if Swiggy brings incremental volume. A 50-subscriber mess pays about ₹4,388 a month. Each new subscriber adds about ₹497 a month after the fee (30% margin assumed). Break-even needs about 4 incremental subscribers if digitisation saves ₹2,400 a month in waste, bad debt and admin, or about 9 if it saves nothing: roughly an 8% to 18% uplift. Digitisation alone is not enough.

Attribution is verifiable (roster with OTP, or the kitchen's invite; 90-day window; logged). During a pass Swiggy does not push competing Anchor plans (last 7 days excepted), but students can always browse other kitchens.

## Swiggy economics

Per-meal contribution (tech fee 4.5% of ₹75 = ₹3.375, minus ₹2.0 variable cost, minus ₹0.5 tracking on delivered meals):

| Mode | Contribution |
| --- | --- |
| Dine-in or pickup | +₹1.38 |
| Mess delivery | +₹0.88 |
| Swiggy run, 6 meals | −₹3.12 |
| Swiggy run, 8 meals | +₹0.38 |
| Swiggy run, 10 meals | +₹2.47 |
| Swiggy run, 12 meals | +₹3.88 |
| Guest meal at ₹95 | +₹7.50 |
| Swiggy-acquired first plan (₹200 over 26 meals) | +₹5.69 per meal |

| Scenario (per subscriber-month) | Conservative | Realistic | Optimistic |
| --- | --- | --- | --- |
| Contribution | ₹18 | ₹32 | ₹52 |
| Recurring LTV | ₹43 | ₹104 | ₹237 |
| LTV/CAC, Swiggy-acquired (incl. first-plan fee) | **0.62** | 1.44 | 3.50 |
| LTV/CAC, provider-brought | 1.06 | 2.59 | 7.92 |
| Break-even subscribers per city at ₹1 lakh a month overhead | 5,411 | 3,167 | 1,937 |

**This is a thin-margin infrastructure product.** The case rests on meal frequency, retention and Tier-2 supply, not per-meal profit. In the conservative case Swiggy-acquired customers do not pay back. GMV, revenue, contribution and net profit are different numbers, and prepayments are liabilities until meals are served.

## Delivery operating model

Modes: dine-in, pickup, mess delivery, Swiggy community delivery, optional paid doorstep (cost plus). A way of eating can be switched per meal before the cutoff. Switching to a cheaper mode is free. Switching to delivery needs eligibility and the locked fee.

Provider-managed delivery is preferred wherever a mess has staff: at ₹8 per meal it beats a ₹84 run below about 10.5 meals. Swiggy-managed scheduled delivery is the enabling option for kitchens without staff and is a capability Swiggy would need to provide (Eco Saver groups orders, but I have not verified scheduled recurring runs [U]). It is simulated.

**Classes, kept distinct:** fee-only break-even (9 or more meals at ₹84 and ₹10); contribution-supported (8); reserve-funded (7); provider-managed (6 or fewer, or preferred). Full table and overflow rules in `04-unit-economics.md` and `03-business-rules.md`.

**The 14-subscriber activation threshold is a configurable pilot default and is not validated.** The calculator shows how it moves with run cost, fee, confirmation rate and tolerance. It is also sensitive to correlated demand: an undeclared break makes always running Swiggy deeply negative, which is why the adaptive policy and the fallback ladder exist.

**No auto-conversion to pickup.** Delivery promised at purchase is honoured through the fallback ladder, funded inside a capped reserve. If delivery is impossible, the credit is restored and the fee refunded.

## Payment and settlement

The student pays through Swiggy payments; the prepayment is a liability. Each served meal settles to its kitchen **T+2**; at pass close a true-up pays the kitchen the repriced charge and the student gets the refund, with `paid = eaten + true-up + refund`. No breakage income.

| Option | Cash flow vs a monthly advance | Swiggy exposure | Regulatory risk | Decision |
| --- | --- | --- | --- | --- |
| T+2 on served and eligible locked meals | About 15 days less float, steadier daily | None | Low | Default |
| Weekly | Worse (average lag about 5.5 days) | None | Low | Optional |
| Locked-meal advance, 50% at cutoff | Close to status quo | One slot of 50% | Medium [U] | SIM only, pending legal |
| Forecast advance | Best | Up to 7 days | High [U] | Phase 2 |

Illustration [A]: a mess with ₹3,250 daily gross is on average about ₹48,750 ahead under a monthly advance, about ₹6,500 behind under T+2, and about ₹3,250 behind with the locked-meal advance. How messes collect today is a top validation item.

## Competitive differentiation

| Alternative | Their model | Difference |
| --- | --- | --- |
| Swiggy 99 Store [V] | Quick-prep restaurant meals at ₹99, free delivery via Eco Saver, no commitment | Home-style thali, skip without loss, kitchen identity, dine-in |
| Swiggy Daily (relaunched 2024 [V], status unknown) | Kitchen and home-chef subscriptions for PGs and hostels | Digitises messes already near students; campus rules; cluster delivery |
| Zomato Everyday (closed 2025 [V]) | Home-style subscriptions | Lower cost to serve: usage-based fee, provider delivery first |
| WhatsApp mess | Manual, monthly | Skip, tracking, ratings, settlement |

## Risks and pilot

See PRD sections 40 and 43. Pilot gates [A]: plan-to-confirm at least 0.7; fallback on at most 10% of cluster-days; shortfall at most ₹2 per delivered meal; kitchen retention at least 80% at week 8.

## KPIs

North star: weekly redeemed meals. Student: plan-to-confirm, skip rate, renewal, guest share, Health+ attach. Kitchen: retention, fulfilment, projected vs actual settlement. Delivery: activation time, meals per run, fallback rate, shortfall per meal. Swiggy: contribution per subscriber-month, CAC, LTV/CAC, reserve use.
