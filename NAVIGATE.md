# Newmarket 3D Navigate

Open `/public/navigate/` on the preview. This self-contained client uses the existing brand files and tenant records. There is no link from the main shopper app. The diorama uses fixed orthographic projection, extruded walls, illustrative heights and roof cutaways. WebGL is only probed to choose the initial mode. All drawing works on Canvas 2D and SVG.

## Evidence and limits

- [August 2024 brochure](https://moolmangroup.co.za/wp-content/uploads/2024/07/6683-MALL-AT-NEWMARKET-BUILDING-BROCHURE_AUG-2024.pdf), PDF page 5 (printed pages 7–8). Simplified retail polygons in footprint.js use spread points with a top-left origin. Numbers in that file identify source drawing shapes. Gaps on this leasing plan are approximate. Streets and parking are context only. The plan gives no measured access, height or clearance data.
- [Mall directory](https://www.mallatnewmarket.co.za/newmarket-mall-store-directory) checked 12 December 2026 against src/tenants.js. The preview uses all 72 repo names with normalized search. The public directory gives Seattle Coffee Company 5–7 where the repo says “At Food Lover’s Market”. Makro has no numbered unit there. Retain the repo road description. Dis-Chem 9 vs historical 10, Mr Price Home 59 vs Decathlon, Spur 39–41 vs plan 41–42 and Crazy Store 19A vs nearby 19B are withheld from location matching.
- model.js holds 17 selected roof pins, three court landmarks, five separate frontage stops and an explicit undirected edge list. Each segment is a visual interpretation of open space in the historical plan. There is no measured scale for navigation. A–E are road approaches. The route stops outside the retail outline. No last leg to a roof pin is permitted.
- Checkers Hyper, Food Lover’s Market, FNB, Incredible Connection and Mugg & Bean have demo routes from Courts 1, 2 and 3. Builders and Virgin Active have pins only. There is no inferred crossing through parking.

## Checks run on the preview source

- npm test passed 64 tests including all four navigate tests. Four existing integration tests skipped without TEST_REDIS_REST_URL. The route tests enumerate all court and directory combinations, reject A–E, check the edge list and intersect every segment with the traced outlines. They do not measure corridor width.
- npm run build succeeded. Served dist using a local static server on port 8040. Ran `CHROMIUM_PATH=/usr/bin/chromium node tools/navigate-smoke.cjs` with Playwright available locally. Set BASE to override the local origin and CAPTURE=1 for desktop and mobile screenshots.
- Chromium passed at 1380 × 860 and touch-emulated 390 × 844, including callouts, playback pause/resume and reset. Also passed at 360 × 740 with reduced motion and 1280 × 800 with WebGL context creation forced to return null. All four exercised keyboard search, unit conflicts, unknown text, unavailable routes, directory filters, changing court, 2D, zoom and map notes.

## Field checks before pedestrian use

1. Confirm court signs, exact positions and the public doors for the five demo stores. Record each door centre relative to two fixed corners, clear opening width, thresholds and operating restrictions.
2. Walk the Court 1–2 spine in both directions, the Court 3 branch and the short ends by Checkers and Food Lover’s. Record bends, lengths, narrowest unobstructed widths, slopes, stairs, ramps, kiosks and temporary barriers.
3. Locate public approaches and safe pedestrian crossings to Builders and Virgin Active before adding edges. Check tenant signage at 9/10, 59, 5–7, 39–42 and 19A/B. Obtain an approved current plan and confirm the measured control points with centre management.
