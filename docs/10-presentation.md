# Presentation pack

> **Concept prototype. Not a live Swiggy product.** Figures are illustrative pilot hypotheses. Primary-research slots are placeholders until real data exists. Never present a placeholder as a finding.

## Five-slide structure

### 1. Campus insight

**Headline:** Students pay for meals they skip, and the last two attempts at daily meals did not last.
- Verified context: Swiggy Daily (2019) shut in 2020 for weak demand, relaunched May 2024 for PGs and hostels; Zomato Everyday shut May 2025 with no path to profitability; 99 Store sells ₹99 restaurant meals with free delivery [V, sources in `09-verification-log.md`].
- Our campus evidence (to fill from research, **no invented numbers**): average monthly food spend [ ]; meals skipped per week [ ]; share who would use skip-without-loss [ ]; price acceptance at ₹75 [ ]; pre-registrations per drop point [ ].
- Visual: one student's week with skipped meals highlighted.
- Speaker note: say clearly that the survey is in progress if it is; show the instrument, not a made-up result.

### 2. Proposed solution

**Headline:** The subscription and operations layer for the messes students already use.
- Anchor Pass: one kitchen, one slot, skip any meal before its cutoff and keep the credit. Fixed validity, usage-based refund.
- Dine-in, pickup, mess delivery or Swiggy community delivery, chosen meal by meal.
- Guest Meals at other kitchens; Health+ from the same kitchen; dietary safety that never swaps silently.
- Kitchens: forecast, prepaid commitments, no monthly fee, T+2 settlement.
- Visual: the Studio screenshot (phone, kitchen, ops).

### 3. User journey and experience

**Headline:** One skip, three views change at once.
- Aarav buys lunch and dinner from two messes in one payment, plans the week, skips tomorrow's lunch.
- His credit stays, the banana is cancelled, the kitchen sees one fewer meal (not yet binding), the batch drops 14 to 13, earnings update, ops reflects it.
- Visual: the "What changed" panel. Mark which parts use Swiggy MCP (backup meal) and which are simulated.

### 4. Business impact

**Headline:** A thin-margin infrastructure business whose value is frequency and supply, not per-meal profit.
- Per subscriber-month contribution about ₹18, ₹32, ₹52 (conservative, realistic, optimistic) [A].
- Delivery is funded in four distinct ways: fees only (9+ meals), tech contribution (8), reserve (7), or the mess itself (6 or fewer).
- Swiggy-acquired customers pay back only above the conservative case (LTV/CAC 0.62, 1.44, 3.5).
- A usage-based fee is the only model that covers cost at every kitchen size.
- What must be true: density, confirmation rate, kitchens staying, a market of a few thousand subscribers per city.
- Visual: scenario table and the shock table.

### 5. Execution and scalability

**Headline:** A gated pilot with the delivery promise bounded in advance.
- 8 to 10 kitchens, 2 to 3 clusters, about 8 weeks; gates on plan-to-confirm, fallback rate, shortfall per meal, kitchen retention.
- Delivery plans sold only in Live clusters; worst-case reserve exposure per cluster about ₹1,360.
- MCP: what exists today (addresses, search, cart, payment, tracking, Instamart search), what we build (everything subscription-shaped), what we simulate.
- Roadmap: locked-meal advance, Instamart ordering, loyalty, then Open Pass and AI planning.

## Prototype video walkthrough script (about 3 minutes)

| Time | Scene | Voiceover | On-screen label |
| --- | --- | --- | --- |
| 0:00 | Swiggy home with MealPass tile | "Students pay for meals they skip. MealPass is the subscription layer for the messes they already use." | Concept prototype |
| 0:20 | Discover, filters, compare two kitchens | "Only meals that match my diet. A veg-only kitchen versus a mixed kitchen, disclosed up front." | |
| 0:40 | Plan builder and combined checkout | "Lunch from one mess, dinner from another, one payment. Delivery fee is locked for the whole pass." | Simulated payment |
| 1:05 | Open Demo Studio | "Phone, kitchen and operations share one state." | |
| 1:15 | Skip tomorrow's lunch | "I skip before the cutoff. My credit goes up by one, the banana is cancelled." | |
| 1:30 | Kitchen and ops react | "The kitchen sees one fewer planned meal, still not binding. The delivery batch goes from 14 to 13. Earnings update. Ops sees the demand change." | What changed panel |
| 1:55 | Move to the cutoff | "At 8 AM the meal locks. Production is now binding and a skip is refused." | Demo clock |
| 2:10 | Guest meal and Share My Meal | "Eat elsewhere without losing the pass. Or hand a confirmed meal to a PG-mate." | |
| 2:25 | Backup meal through Swiggy | "If a mess cancels, order from Swiggy Food. Addresses, search, cart, payment and tracking use the documented MCP tools." | **MCP mock** or **Live Swiggy MCP**, Powered by Swiggy |
| 2:45 | Credits and refund calculator | "Buy 30, eat 20: pay the 20-meal rate, get the rest back." | |
| 2:55 | Ops economics | "Thin margins, honestly shown. The model works where density is proven." | Illustrative figures |

## Judge objections and answers

1. **Why not extend Swiggy Daily?** Daily sources kitchens. MealPass digitises messes students already use and adds campus rules and PG-cluster delivery. Both can share payments and riders.
2. **Zomato Everyday shut and Daily struggled. Why this?** Both cited demand or profitability. We keep cost low (usage-based fee, mess-delivered first), sell delivery only where density is qualified, and bound the downside with a capped reserve. We are not claiming it will succeed; the pilot gates test it.
3. **The margins are thin.** Yes. About ₹18 to ₹52 per subscriber-month. The value is meal frequency, retention and Tier-2 supply. We show break-even per city and the conservative case where Swiggy-acquired customers do not pay back.
4. **Why would messes join?** A forecast, prepaid commitments, no monthly fee, T+2 settlement and incremental customers. A 50-subscriber mess needs roughly 4 to 9 extra subscribers to break even on the fee, so digitisation alone is not the pitch.
5. **What stops them going off-platform?** Skip protection, payment, settlement and ratings only work on the platform, and our fee is small. We do not claim a hard moat.
6. **Why not free delivery like 99 Store?** Delivery is priced in and locked; dine-in and pickup are free. Free delivery needs density that a PG cluster only sometimes has.
7. **Can students exploit unlimited skipping?** Validity is fixed, one credit per slot per day, and unused credits are repriced to the right tier at the end, so buying big and refunding does not pay.
8. **What if density drops?** A fallback ladder, a capped reserve and a rule that delivery is never silently turned into pickup. Worst case per cluster is about ₹1,360 over a plan.
9. **Is the prepayment revenue?** No. It is a liability until meals are served.
10. **Is 14 subscribers validated?** No. It is a configurable pilot default and the calculator shows how it moves.
11. **Why Share My Meal?** A low-cost community and trial hook. It is not in the economics.
12. **What is real in the demo?** Business logic and shared state are real. Payments, tracking and kitchen payouts are simulated. MCP calls use the documented shapes through a mock unless a token is configured, and the chip says which.
13. **Allergen safety?** We disclose and filter strictly. We do not guarantee allergen-free preparation.
14. **Why Kanpur?** A Tier-2 campus town with dense PG living and lower order density for Swiggy.

## One-minute pitch

"Every month, students pay their mess for meals they never eat. They cannot skip, they cannot switch, and the mess cannot plan. MealPass is the subscription and operations layer for the messes students already trust. Buy a pass from your mess, plan your week, and skip any meal before its cutoff without losing it. Eat at the mess, pick it up, or have it delivered, meal by meal. Want something different? Buy one guest meal elsewhere and keep your credit. For the kitchen, you see tomorrow's meals today, get paid two days after service, and pay only for meals you serve. For Swiggy, it is a recurring daily habit in cities where order density is thin, built on payments and riders Swiggy already has. The economics are thin and we show them honestly: delivery is sold only where density is proven, and the mess delivers when a batch is small. We built a working prototype where one skip updates the student, the kitchen and operations at once. Next, a gated pilot."
