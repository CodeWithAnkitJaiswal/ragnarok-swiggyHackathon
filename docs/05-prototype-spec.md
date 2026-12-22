# Prototype specification

> **Concept prototype. Not a live Swiggy product.** Everything marked SIM is simulated. Sample data is fictional.

## Goals

A mobile-first student experience that looks like a natural future part of the Swiggy app, a kitchen dashboard that shows how MealPass improves daily operations, and a lightweight operations dashboard, all driven by **one shared state** so a change in one appears in the others immediately.

## Run it

```
npm install
npm run dev          # http://localhost:3000
npm test             # unit and property tests (Vitest)
npm run e2e          # Playwright against a running dev server on :3100 (uses installed Chrome)
```

No environment variables are needed. No Supabase credentials and no MCP access are required.

| Route | What it is |
| --- | --- |
| `/` | Swiggy-style home with MealPass entry |
| `/mealpass/*` | Student app (dashboard, discover, compare, kitchen profile, plan, checkout, calendar, Health+, guest, hold, credits, track, share, backup, account) |
| `/provider` | Kitchen dashboard |
| `/ops` | Operations dashboard |
| `/studio` | **Demo Studio**: phone, kitchen and operations side by side with demo clock, scripted skip and reset |

## Architecture

```
src/domain      pure TypeScript: types, config, ladder + refund maths, dietary safety, fees,
                delivery classes + probability + shocks + Monte Carlo, economics,
                engine (idempotent commands, time advance), selectors, seed
src/store       zustand: app state (persisted, broadcast across tabs and iframes), cart
src/mcp         documented-schema mock adapter, adaptive client (live or mock), types
src/app/api/mcp optional server-side proxy to Swiggy MCP (token via env, staging by default)
src/app         Next.js App Router pages
src/components  UI primitives, student shell, sheets, dashboards
supabase        SQL migration for the later Supabase phase (not wired)
tests, e2e      Vitest and Playwright
```

**Shared state.** The store holds the whole `AppState`. Every command is a pure function `(state, input) → { state, result }` that runs on a clone, so failures leave state untouched, and an idempotency key returns the first stored result on repeat. After each successful command the store persists to localStorage and posts the new state on a `BroadcastChannel`. Other tabs and the Demo Studio iframes adopt it. No backend is needed to demonstrate connected behaviour.

**Demo clock.** The clock is part of the state. Controls advance to the next meaningful event (cutoff, preparation start, dispatch, delivery, auto-redeem), by hours or days, or past T+2 to see settlement. Time only moves forward; Reset restores the seed and the clock (Tuesday 22 Dec, 7:00 PM).

## The strongest demonstration (Studio)

1. Open `/studio`. Phone shows Aarav. Kitchen shows Annapurna's tomorrow lunch: 27 planned or forecast, 0 locked, banana prep 5. Ops shows meals tomorrow.
2. Press **Skip Aarav's lunch tomorrow** (or skip on the phone).
3. Within a second: the phone shows Skipped and the banana cancelled; the kitchen's planned and variant quantities fall by one, banana prep falls by one, **locked stays 0**, projected earnings fall; the community batch drops 14 to 13 and its class is re-evaluated; ops shows skipped +1 and meals −1; the "What changed" panel lists before and after.
4. Press **Next event** repeatedly until the 8:00 AM cutoff: meals Lock, locked production appears, a further skip is rejected.
5. Press **Reset demo**.

This is covered by an automated test (`e2e/studio.spec.ts`).

## Real vs simulated

| Area | Status |
| --- | --- |
| Subscriptions, credits, planning, skip, holds, refunds, guest meals, Health+, batching, eligibility, settlements, Share My Meal | Our own backend logic (pure TypeScript). Data is sample data |
| Payment, UPI, QR, OTP, tracking, rider app, kitchen payouts | **SIM** |
| Swiggy MCP: addresses, search, cart, payment status, tracking, Instamart search | Documented-schema **mock** by default. Live through `/api/mcp` only when `SWIGGY_MCP_ACCESS_TOKEN` is set. **Live path not exercised [U]**. A chip on every MCP screen says which |
| Scheduled Swiggy community delivery | Proposed Swiggy capability, **SIM** |
| FSSAI numbers, ratings, kitchen details, student names, prices | Fictional sample data |

## Brand and imagery

Brand orange `#FD5004` is sampled from the official Swiggy square logo (https://mcp.swiggy.com/builders/docs/operate/brand-guidelines/); no hex code was guessed. The official square logo is used in dashboards. MCP-backed screens show the exact "Powered by Swiggy" badge (and "Powered by Instamart" for Instamart). The prototype carries a "concept prototype" banner and makes no "official app" claim. Food photos are open-licence images from Wikimedia Commons, with attribution in `public/images/ATTRIBUTION.md`; no Swiggy or Zomato imagery is used. Where a photo is missing a gradient tile is shown.

## Accessibility and polish

Focus rings, labelled controls, `aria-pressed` and `aria-live` where state changes, reduced-motion support, tap targets of at least 40 px, bottom sheets that close on Escape. Hindi labels are in the roadmap.

## Out of scope

AI meal planning, advanced demand forecasting, Open Pass, paid Meal Rescue, Instamart ordering, a real payment gateway, real authentication, a native app.
