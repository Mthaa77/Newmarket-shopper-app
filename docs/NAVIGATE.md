# Newmarket 3D Navigate

Open `/public/navigate/` on the preview. Run npm ci and npm run build, then serve dist. The build copies the pinned Three.js modules locally. The source-only development server does not copy those modules. The shopper app links to supported frontages from the map and store profiles. For example, `/public/navigate/?shop=checkers-hyper` opens the illustrative route to Checkers Hyper and links back to its profile. The 2026 store plan at `#/site-plan/stores` is a separate diagram.

The perspective camera shows an illustrative concourse facing each active segment. It unfolds the route into a local forward axis. Architecture, display bays, lighting, planters and scene scale are entirely conceptual. The inset route and trailing camera stop at the frontage preview. Switch to 2D for plan bearings, bends and progress. There is no claim about actual finishes, visibility, signs, doors, accessibility or present occupancy. Court names and signs still need on-site verification.

## Evidence and limits

- [August 2024 brochure](https://moolmangroup.co.za/wp-content/uploads/2024/07/6683-MALL-AT-NEWMARKET-BUILDING-BROCHURE_AUG-2024.pdf), PDF page 5 (printed pages 7–8). Simplified retail polygons in footprint.js use spread points with a top-left origin. Numbers in that file identify source drawing shapes. Gaps on this leasing plan are approximate. The plan gives no measured access, height or clearance data.
- [Mall directory](https://www.mallatnewmarket.co.za/newmarket-mall-store-directory) checked 12 December 2026 against src/tenants.js. The preview uses all 72 repo names with normalized search. The public directory gives Seattle Coffee Company 5–7 where the repo says “At Food Lover’s Market”. Makro has no numbered unit there. Retain the repo road description. Dis-Chem 9 vs historical 10, Mr Price Home 59 vs Decathlon, Spur 39–41 vs plan 41–42 and Crazy Store 19A vs nearby 19B are withheld from location matching.
- model.js holds 17 selected roof pins, three court landmarks, five separate frontage stops and an explicit undirected edge list. Each segment is a visual interpretation of open space in the historical plan. There is no measured scale for navigation. A–E are road approaches. The route stops outside the retail outline. No last leg to a roof pin is permitted.
- Checkers Hyper, Food Lover’s Market, FNB, Incredible Connection and Mugg & Bean have demo routes from Courts 1, 2 and 3. Builders and Virgin Active have pins only. There is no inferred crossing through parking.

## Checks on 13 December 2026

- npm ci, npm run build and npm test. 65 tests passed. Four existing integration tests skipped without TEST_REDIS_REST_URL. The five Navigate tests include interpolation samples across every court-to-stop path, outline intersections, endpoint identity, directory conflicts and rejection of road starts.
- Served dist on port 8111 and ran tools/navigate-smoke.cjs with Playwright 1.62.1 and Chromium. Set CHROMIUM_PATH for system Chromium and CAPTURE=1 to write screenshots into evidence/. Desktop 1440 × 900 and emulated touch 390 × 844 covered keyboard search, focus, unknown names, directory filtering, unsupported paths, pause, replay, court changes, multi-edge playback and progress retention across 2D and 3D. Mobile target sizes were checked on the initial screen. Reduced motion at 390 × 844 and a forced WebGL context failure at 1280 × 800 passed separately. These were browser tests on a local production build, not physical device tests.
- [Desktop](../evidence/desktop.jpg), [phone](../evidence/phone.jpg), [arrival](../evidence/arrival-390.jpg), [Court 3 plan](../evidence/plan-1440.jpg). The route ribbon, amber stop and primary action remain distinct in a 400 px desktop thumbnail. Fine print requires full size.
- [Optional silent reel](../evidence/concourse.mp4) and [HyperFrames reproduction steps](../reel/README.md). HyperFrames 0.10.40 lint returned zero errors or warnings. FFprobe confirmed 240 frames over 10 seconds. Reviewed sampled plan, playback and stop frames.

## Field checks before pedestrian use

1. Confirm court signs, exact positions and the public doors for the five demo stores. Record each door centre relative to two fixed corners, clear opening width, thresholds and operating restrictions.
2. Walk the Court 1–2 spine in both directions, the Court 3 branch and the short ends by Checkers and Food Lover’s. Record bends, lengths, narrowest unobstructed widths, slopes, stairs, ramps, kiosks and temporary barriers.
3. Locate public approaches and safe pedestrian crossings to Builders and Virgin Active before adding edges. Check tenant signage at 9/10, 59, 5–7, 39–42 and 19A/B. Obtain an approved current plan and confirm the measured control points with centre management.
