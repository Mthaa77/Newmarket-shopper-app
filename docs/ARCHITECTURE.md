# Architecture and HTTP contracts

The same [eight handlers](../api) run under Vercel Functions and the [Express adapter](../server.js). The client is a hash-routed ES module application. There is no separate frontend repository, SQL migration step or background reporting worker.

```mermaid
flowchart LR
  Shopper[Shopper] --> UI[Browser app]
  Staff[Staff] --> UI
  UI -->|Same origin| API[HTTP handlers]
  UI -->|Public shell| SW[Service worker]
  UI -->|Local preferences and passes| Device[Device storage]
  API --> Policy[Session and role checks]
  Policy --> Services[Server libraries]
  Services -->|HTTPS REST| DB[(Redis)]
  UI -->|Arrival views| Maps[Google Maps]
```

## Trace a change

| Area | Start reading | Check alongside it |
| --- | --- | --- |
| Navigation and page lifecycle | [app.js](../src/app.js), [views.js](../src/views.js) | [Settings](../src/settings.js), [PWA updates](../src/pwa.js) |
| Stores and hours | [tenants.js](../src/tenants.js), [data.js](../src/data.js) | [Directory validation](../src/directory-content.js), [public snapshot](../src/offline.js) |
| Visit planning and maps | [Visit builder](../src/visit-builder.js), [site plan](../src/site-plan.js) | [Map model](../src/map-model.js), [walkthrough notes](NAVIGATE.md) |
| Account lifecycle | [Studio handler](../api/studio.js), [server sessions](../lib/studio-access.js) | [Browser state](../src/studio-admin.js), [tab changes](../src/hub-connection.js) |
| Promotion workflow | [Offers](../src/promotions.js), [Hub](../src/studio-hub.js) | [Campaigns](../api/campaigns.js), [validation](../lib/campaign-forms.js) |
| Till and voucher state | [Weekend Pass](../src/weekend-pass.js), [QR renderer](../src/pass-qr.js) | [Pass service](../lib/weekend-passes.js), [atomic operations](../lib/pass-scripts.js) |
| Performance of offers | [Live results](../src/live-results.js), [CSV](../src/campaign-report.js) | [Activity keys and counts](../lib/campaign-attribution.js) |
| Court enquiries | [Exhibition UI](../src/exhibition-ui.js), [rules](../src/exhibition-records.js) | [Review and booking handler](../api/exhibitions.js) |

## Interactive map and gallery

The [shopper map](../src/map.js) owns the selected store, entrance and visit order. Its [frame adapter](../src/map-model.js) checks both the message origin and the sending frame. It exchanges data with the [G1 viewer](../public/maps/mall-newmarket-3d.js) after the viewer has loaded. [Startup](../public/maps/start.js) reports unavailable WebGL so the shopper can switch to the original 2D plan. The 3D court walkthrough under `public/navigate` is a separate experience.

- [G1 geometry](../public/maps/g1-plan.js) uses a 1500 × 1060 drawing. The 2026 unit labels in [site-units.js](../src/site-units.js) provide the directory crosswalk. A changed directory unit invalidates its link until someone verifies the new position. The older 2D image has a separate coordinate system.
- [Landmarks](../public/maps/g1-landmarks.js) supply six dining locations and Makro. [Walkways](../public/maps/g1-walks.js) supply the illustrative network and gate estimates. A visit missing any stop or including an outlying property keeps its numbered pins and omits the connecting line. Use `node --test test/g1.test.js` after editing the drawing or directory. Run `npm run test:map` for browser integration.
- The [homepage gallery](../src/gallery.js) uses local images and source credits from [media.js](../src/media.js). Update the [offline manifest builder](../build-pwa.mjs) when replacing photos. Each scene has a caption and an app destination. Opening the viewer, hiding the tab or leaving the viewport pauses autoplay. Run `npm run test:shopper` to check the gallery in both browser engines offline.

## Request rules

The browser uses same-origin requests. Send writes as `POST` with `Content-Type: application/json` and an object body containing `action`. The shared [request policy](../lib/write-origin.js) caps JSON at 512 KiB and rejects cross-origin writes. The one-time bootstrap operation uses a server-side bearer credential. Keep staff cookies and keys out of URLs and JavaScript. The marketing and retailer permissions below refer to named accounts.

| Route | Read | Write |
| --- | --- | --- |
| `/api/directory` | Public overrides and source. The UI merges them with the bundled directory. | Staff changes go through Studio. |
| `/api/campaigns` | Public catalogue. Marketing can request `?studio=1` or `?report=1&end=YYYY-MM-DD`. | Public `metric`. Retailers `submit` and `resubmit` for their store. Marketing can also edit, request `changes`, approve, feature, withdraw or create a placement. |
| `/api/studio` | `?session=1` returns the current identity or null. `?workspace=1` loads the role-specific workspace. `?results=1` requires marketing. | Login, logout, one-time bootstrap, staff access, retailer proposals and listing reviews. `present` and `switch` require the configured showcase. |
| `/api/passes` | QR rendering for older clients. Current clients generate the image locally. | Shoppers claim and check status. Marketing sets limits. The assigned retailer confirms redemption. |
| `/api/exhibitions` | Published events or the marketing queue with `?staff=1`. | `enquire` when enabled. Marketing uses `review`. The protected showcase uses fictional examples. |
| `/api/preview` | Campaign metadata and JPEG covers. Private artwork requires the appropriate signed-in role and store. | None |
| `/api/wayfinding` | Entrance and court redirects, plus QR images for supported paths. | None |
| `/api/maps-config` | Optional browser-visible Maps key. | None |

[Rewrites](../vercel.json) send `/p/<campaign-id>?s=<placement>` to the metadata handler and `/map/<point>` to wayfinding. A plain offer link remains usable without script. The script navigates to the same-origin shopper route. The separate camera QR carries the pass in a URL fragment. Treat the image and link as confidential.

**Response handling.** A successful GET may represent a signed-out session or an empty catalogue. Check the returned object. On 400 or 415, correct the fields or media type. On 401 or 403, check session and role. On 409, reload the current revision before deciding whether to resubmit. On 413, reduce the upload. On 429, respect the rate window. On 503, preserve the user's work and check configuration and storage. Some responses are empty or images. Check status and content type before parsing JSON.

## Data and consistency

- Production starts at `newmarket:campaigns:v1`. Shared previews append `:preview:<namespace>`. The prefix comes from [promotion-storage.js](../lib/promotion-storage.js). Keys under a prefix include accounts, sessions, directory changes, listing reviews, campaigns, placements, daily counters, passes, exhibitions and an audit list. A prefix separates records logically. Use separate databases to isolate access and backups.
- The store ID is the join key. A unit change suppresses unverified map pins. An editor submits a listing revision and can resolve the exact retailer proposal reviewed. Preserve conflicts for the next reviewer.
- A retailer submission moves through review, optional corrections, approval and possible withdrawal. Dates are inclusive in Africa/Johannesburg. The public catalogue may retain ended approved offers for saved links. Use [the active predicate](../src/campaigns.js) before displaying a live offer or allowing a claim.
- A hold lasts up to ten minutes, capped at the campaign's closing midnight. Redis scripts check remaining stock and staff credentials. Retrying the same redemption can return the previous receipt. The marketing report counts interactions, including repeats. It does not establish revenue or unique visitors.
- The marketing board polls every ten seconds while visible and stops after thirty minutes until resumed. It covers active offers since midnight SAST. The CSV spans seven calendar days and can include ended offers.
- An exhibition enquiry requests dates. Marketing records the quote and contract before confirmation. Publication requires confirmation, payment status, a title and a summary. The service checks for confirmation conflicts within each court. The application does not charge a customer.

## Packaging and offline behaviour

[The build](../build.mjs) validates production settings, copies public runtime files and bundles browser code with esbuild. The standalone concourse imports two additional data modules from `dist/src`. [The worker builder](../build-pwa.mjs) hashes public files and the response policy. [The service worker](../sw.js) installs only the declared shell and verifies each asset. It bypasses API calls, writes and share routes. Protected preview HTML uses the exact build output with static security headers.

After installation, the shopper can reuse supported screens, saved information and the reference plan offline. Live status, sign-in, approval, redemption and booking changes require a connection. Test both fresh and previously installed clients after changing routes, the worker or cached content.
