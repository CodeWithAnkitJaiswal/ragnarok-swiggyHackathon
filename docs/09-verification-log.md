# Verification log

> Records what was verified, what was not, and why. A source that could not be read is left **[U]**. Nothing here is a legal opinion.

## Verified [V]

| Claim | Source | Date of source | Accessed | Notes |
| --- | --- | --- | --- | --- |
| Swiggy MCP has 4 servers and 62 tools (Food 20, Instamart 16, Dineout 11, Scenes 15) | https://mcp.swiggy.com/builders/docs/reference/ | n/a | build session | Official |
| Endpoints `mcp.swiggy.com/food`, `/im`; staging `mcp-staging.swiggy.com` with seeded data, no real orders; production invite-only after a working staging integration | https://mcp.swiggy.com/builders/docs/operate/access/ | n/a | build session | Official |
| OAuth 2.1 with PKCE and Dynamic Client Registration | https://mcp.swiggy.com/builders/docs/ | n/a | build session | Official |
| Tool parameters and output shapes for `get_addresses`, `search_menu`, `update_food_cart`, `place_food_order`, `track_food_order`, Instamart `search_products` | `…/reference/food/<tool>/`, `…/reference/instamart/search_products/` | n/a | build session | Official. Request item shape inside `cartItems` is not documented on the page and is marked INFERRED in `src/mcp/types.ts` |
| UPI flow: `PENDING_PAYMENT` is not placed until payment succeeds and `confirm_order` runs; no blind retry; cancellation only in the Swiggy app | https://mcp.swiggy.com/builders/docs/reference/food/place_food_order/ | n/a | build session | Official |
| Brand rules: exact "Powered by Swiggy" badge, no hiding the Swiggy brand, avoid "official app" claims | https://mcp.swiggy.com/builders/docs/operate/brand-guidelines/ | 7 Dec 2026 (page) | build session | Official |
| Swiggy Daily launched 2019, shut 2020 | https://www.techcircle.in/2020/09/25/swiggy-shuts-down-home-cooked-meals-platform | 25 Sep 2020 | build session | Also: Tinmen ended Dec 2019 |
| Reasons for Daily shutdown: weak demand, worsened by closures | https://entrackr.com/2020/09/exclusive-swiggy-shuts-down-homestyle-food-ordering-app-swiggy-daily/ | Sep 2020 | build session | **Anonymous sources**; Swiggy's own comment cites the pandemic and priorities |
| Daily relaunched in May 2024 in the main app, targeting PGs, hostels and office-goers | https://www.indiatoday.in/technology/news/story/swiggy-to-start-delivering-home-cooked-meals-starting-at-rs-200-all-over-again-2538603-2024-05-13 | 13 May 2024 | build session | Current status unverified |
| Zomato Everyday and Quick shut, no path to profitability | https://food.ndtv.com/news/zomato-shuts-down-quick-15-minute-delivery-and-everyday-homecooked-meals-services-8310140 | 2 May 2025 | build session | Read via a text proxy (direct fetch blocked) |
| Swiggy 99 Store: ₹99 meals, Eco Saver, 175+ cities including Lucknow | https://www.swiggy.com/corporate/press-release/swiggy-introduces-99-store-leads-the-way-in-affordable-market-expansion-with-dishes-at-flat-%E2%82%B999-free-delivery-across-175-cities-in-india/ | date not captured | build session | Official press release |
| 99 Store ₹49 to ₹149, Eco Saver groups multiple orders; student Swiggy One discount in May; commissions 16% to 30% vs 8% to 15% | https://economictimes.indiatimes.com/tech/startups/what-is-swiggys-99-store-for-gen-z-and-price-conscious-users/printarticle/122183218.cms | 2025 (not captured) | build session | Secondary source |
| Swiggy corporate history (Genie shut May 2025, Stores closed 2021, Access sold 2023) | https://en.wikipedia.org/wiki/Swiggy | n/a | build session | Secondary; verify against primary |

## Conflicts

The GitHub manifest README (https://github.com/Swiggy/swiggy-mcp-server-manifest) says third-party app development is not permitted and orders are COD only. The newer builders documentation describes localhost building, a staging access process and a UPI payment flow. The newer documentation is treated as current. Confirm with builders@swiggy.in.

## Not verified [U]

| Topic | Needed source | Why not done | Impact |
| --- | --- | --- | --- |
| FSSAI licensing and registration thresholds, e-commerce FBO obligations, cold-chain limits | fssai.gov.in | Search engines returned a bot challenge during the build | Kitchen onboarding, add-on rules |
| GST on restaurant service supplied through an e-commerce operator; GST on Swiggy's fees | cbic-gst.gov.in | Same | Pricing display, fee model |
| RBI payment aggregator and prepaid-instrument rules for prepaid credits and escrow | rbi.org.in | Same | Payment architecture; credits are kept kitchen-specific to limit exposure |
| Consumer Protection (E-Commerce) Rules 2020 | consumeraffairs.nic.in | Same | Grievance, disclosures |
| DPDP Act 2023 and minors' consent | meity.gov.in | Same | Student data |
| Labour codes for delivery partners | labour.gov.in | Same | Rider terms |
| Kanpur mess and tiffin prices | Primary research | Not collected | Price anchor |
| Swiggy Daily and 99 Store coverage near CSJMU | Swiggy app in Kanpur | Not checked | Competition |
| Swiggy's actual cost of a scheduled run | Swiggy ops | Not available | Delivery maths |
| Eco Saver mechanics for scheduled recurring runs | Swiggy | Not available | Feasibility of Swiggy-managed delivery |
| Live MCP calls against the real service | Builder access | Not applied for | The live path is written but not exercised |

## Process notes

Direct fetches of some publisher pages returned HTTP 403; a text proxy was used for those (NDTV, TOI snippet). Search engines were blocked by a bot challenge for the regulatory queries. Wikimedia Commons was used for open-licence photos; some searches were rate-limited and retried, and unsuitable matches were replaced (the milk photo was dropped in favour of a placeholder tile).
