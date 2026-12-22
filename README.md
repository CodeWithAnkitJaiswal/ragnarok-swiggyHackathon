# Swiggy MealPass (concept prototype)

> **Concept prototype. Not a live Swiggy product.** Built for Swiggy's Food for Thought Challenge 2.0. Commercial figures are illustrative pilot hypotheses, not Swiggy rates. Names, kitchens, prices and ratings are sample data.

MealPass is a subscription and operations layer for local messes and tiffin kitchens. Students buy an Anchor Pass, plan the week, and skip any meal before its cutoff without losing the credit. Kitchens see a production forecast and get paid T+2. One shared state drives the student phone UI, the kitchen dashboard and the operations dashboard.

## Run

```
npm install
npm run dev            # http://localhost:3000
```

Open `/studio` for the split-screen demo (phone, kitchen, operations). No credentials are needed.

```
npm test               # 90 unit and property tests
npm run typecheck
npm run build
npm run build; npx next start -p 3100   # production build is the reliable target for e2e
npm run e2e                              # Playwright, uses installed Google Chrome (14 tests)
```

## What to try

1. `/studio` → **Skip Aarav's lunch tomorrow**. Watch the kitchen's planned quantity and banana prep fall (locked stays 0), the batch go from 14 to 13 meals, projected earnings update and ops count the skip.
2. Press **Next event** until 8:00 AM. Meals lock; production becomes binding; a further skip is refused.
3. `/mealpass/credits` → refund calculator ("Buy 30, use 20").
4. `/mealpass/profile` → switch to Meera (vegan, peanut allergy) and see what is filtered.
5. `/ops` → Density scenarios, Assumptions. Change a number and watch the economics recalculate.

## Real, simulated, unverified

- **Real logic:** passes, credits, usage-based refunds, holds, guest meals, dietary rules, batching classes, settlement, all in `src/domain`, tested.
- **Simulated:** payments, QR and OTP handover, tracking, kitchen payouts, scheduled Swiggy delivery.
- **Swiggy MCP:** a mock in the documented shapes by default; a live proxy at `/api/mcp` when `SWIGGY_MCP_ACCESS_TOKEN` is set (staging by default). **The live path has not been exercised.** A chip on each MCP screen says which is in use.
- **Unverified:** FSSAI, GST, RBI and DPDP specifics, Kanpur prices, Swiggy Daily status near CSJMU. See `docs/09-verification-log.md`.
- **Not built:** AI meal planning, Open Pass, paid Meal Rescue, Instamart ordering.

## Documentation

See [`docs/README.md`](docs/README.md): business model, PRD, rules, unit economics, research kit, assumptions register, verification log, presentation pack and decision log.

## Branding

Orange `#FD5004` is sampled from the official Swiggy square logo. MCP-backed screens carry the exact "Powered by Swiggy" badge from Swiggy's brand guidelines. Food photos are open-licence images from Wikimedia Commons (see `public/images/ATTRIBUTION.md`).
