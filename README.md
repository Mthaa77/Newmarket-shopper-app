# Mall at Newmarket

An independent, mobile-first guide to Mall at Newmarket in Alberton. See [shopper research and preview notes](docs/NEWMARKET-RESEARCH.md) for the comparison, design decisions and verification plan.

## Promotion Hub preview

See the [five-minute walkthrough, backend audit and verification steps](docs/HUB-DEMO.md). The protected demo uses an isolated namespace, named staff access and a separate presenter sign-in. Start at `/#/studio` or open **More → Promotion Hub**. In this preview, all campaigns, passes and exhibition enquiries are examples. The presentation environment takes precedence over the general setup notes below.

## Run locally

Use Node.js 20 or newer. The preview build serves the packaged directory and links to retailers when campaign storage is unavailable. The local Express server serves `dist/` in production mode.

```sh
npm ci
npm test
VERCEL_ENV=preview npm run build
NODE_ENV=production VERCEL_ENV=preview npm start
```

Open http://localhost:3000. For source development, `npm run dev` serves the unbundled app. The separate court walkthrough needs a build for its local Three.js modules. For isolated, device-only campaign fixtures, use `PROMOTIONS_PREVIEW_FIXTURES=1` on a local development server. Never use shopper data from production in an isolated preview.

### Shopper checks

After building an unconfigured preview, run `npm run test:shopper` with Playwright and Chromium and WebKit installed locally. It starts its own loopback server and checks search, the planner, directory, parking, the store plan and offline reload. Set `BROWSER_ENGINE=chromium` or `BROWSER_ENGINE=webkit` to run one. Set `CHROMIUM_PATH` if using system Chromium. Playwright is optional and the scripts do not download browsers. The existing `npm run test:e2e` runs against a local fixture server after `npm run build`. Redis-backed checks require isolated test storage.

## Shopper routes

- `#/home` opens the guide. `#/welcome` keeps the introduction available.
- `#/directory/all` searches the full directory. `#/directory/dine` filters to dining.
- `#/plan-trip` accepts names, items and lists. Try `coffee + pharmacy + groceries`. Confirm the choices and save to `#/wander`. Optional shorter orders use estimated map distances and a fixed start. Up to nine distinct stops are optimised exactly. For longer trips a nearest-neighbour heuristic is only offered if it shortens the estimated walk.
- `#/site-plan/stores/woolworths` locates shop 63 on the newer building diagram. `#/navigate/visit` shows a saved trip on the route guide. These maps have different source dates and coverage.
- `#/transport/find-my-car` keeps a bay note and optional photo on the device. The shared trip URL contains only store IDs. The parking screen has a separate, explicit sharing action.

## Directory and visitor information

The packaged directory has 72 listings, including Makro as a separate precinct destination. It was checked against the published directory on 4 December 2026. Missing units and individual opening times are left unconfirmed. Centre hours use South African local time.

The 2026 store plan in `src/site-units.js` simplifies unit outlines from page 5 of the [landlord’s building brochure](https://moolmangroup.co.za/wp-content/uploads/2026/08/7385-MALL-AT-NEWMARKET-BROCHURE-2026-V5.pdf). It links 52 listings. Unit 11 contains two directory entries. The 46 and 32–33 outlines are area references for the overlapping directory ranges, and the labelled car wash and vehicle pod are landmarks. The plan provides no measured access routes.

The locator matches by store name, category or shop number. The interactive 3D experience uses the supplied Mall at Newmarket HTML scene, with locally bundled Three.js r160 and OrbitControls. It includes a top-down camera, entrance route previews, a tour and model controls. The in-app store locator and scene synchronise confirmed matches between the current directory and reference geometry. The original 2048 × 1446 plan stays available in 2D and when WebGL is unavailable. Historical labels, building heights and walking routes are reference information. The map links to the centre-published layout and the arrival page links to external road directions.

## Preview features

The arrival page opens with a full-width Street View and links each of the five entrance approaches to its own Google panorama. The shared panoramas and road map work without app credentials. To enable the pin-enabled road map and linked split view, set `GOOGLE_MAPS_BROWSER_KEY` on Vercel or in the local server environment and restrict it to the approved site referrers and Maps JavaScript API. The shared Google views also serve as the fallback.

The shopper preview opens official retailer pages when centre campaigns are unavailable. A retailer link does not establish local availability, inventory or pricing. Favourites, visit stops, routine, trail progress and parking stay in the browser. Settings control appearance, type size, motion, the gallery and the default map mode.

The main shopper files are `src/tenants.js` (directory), `src/errands.js` and `src/visit-builder.js` (planning), `src/site-plan.js` and `src/map.js` (maps), `src/views.js` (page content) and `src/app.js` (navigation and state). The shopper shell uses local DM Sans and Playfair Display files with OFL notices in `public/fonts/`. The [category photography](public/media/discover/CREDITS.md) illustrates activities. The existing centre and licensed brand assets remain distinct.

## Public sources

- [Mall at Newmarket website](https://www.mallatnewmarket.co.za/) and [contact and address](https://www.mallatnewmarket.co.za/newmarket-mall-contact-details)
- [Store directory and layout](https://www.mallatnewmarket.co.za/newmarket-mall-store-directory)
- [Moolman Group property profile and history](https://moolmangroup.co.za/portfolio/mall-at-newmarket/)
- `src/media.js` records the original source URLs. Optimised photographs are served with the app and gallery captions link to the original publishers. The supplied reference JPEG is bundled with the app.

## Promotions and My Visit
Open #/promotions for campaigns and #/studio for the marketing workspace (also accessible from More). Explicit fixture mode runs the labelled device-only preview. In preview mode marketing can submit, approve, feature and withdraw campaigns in the same browser. Shared retailer links require live mode to collect submissions from other devices.

For shared publication, connect an Upstash Redis database to the Vercel project. Confirm that the Production environment has `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (or the `KV_REST_API_URL` and `KV_REST_API_TOKEN` pair). Add a long, random `PROMOTION_ADMIN_KEY` as a server-side environment variable and redeploy. A configured app returns `mode: live` from `/api/campaigns`. An incomplete configuration reports a service error so staff cannot mistake a device-only draft for a shared submission.

Use the marketing key at #/studio to review submissions and generate store-specific submission links. Rotating the marketing key invalidates existing retailer links. Approved dates are inclusive in Africa/Johannesburg. Shares at /p/:id render promotion metadata. Shoppers can retain plans, offers and favourites on their device. Sample promotions are labelled as previews. Existing cover keys resolve to real Newmarket photographs.

### Promotion Hub

Open `#/studio` for the campaign queue, creation and draft editing, approvals, tracked links, Weekend Pass setup, reports, wayfinding signs and retailer invites. Shared previews offer a clearly labelled demo campaign that uses preview storage. Creating the demo more than once opens the existing example.

### Campaign links, reports and wayfinding

In Promotion Hub, approve a campaign and create a placement for each poster, counter or WhatsApp campaign. The studio generates a shareable link and downloadable QR code. Add a published entrance as a starting point when the placement has a known location. A tagged landing associates subsequent campaign actions in that tab with that placement. Weekly reports cover seven Johannesburg calendar dates and can be filtered by campaign and downloaded as CSV. Counts describe interactions. Date-based counts start when the feature is deployed, and daily records are kept for 180 days.

Wayfinding signs route to an entrance on the published layout. Confirm routes on site before using printed signs. Points such as information desks need a confirmed position on the layout before they can be added.

For a shared Vercel preview, set `PROMOTIONS_PREVIEW_NAMESPACE` and a separate `PROMOTION_ADMIN_KEY` for the preview branch. The Redis REST credentials can be reused because all of that preview's campaign, placement and analytics records use the preview namespace. Missing or invalid shared-preview configuration is unavailable. Device-only fixtures require the explicit `PROMOTIONS_PREVIEW_FIXTURES=1` opt-in outside production. Leave the weekly report in manual export mode until recipients and a delivery channel are agreed.

### Newmarket Weekend Pass

Create a campaign with the participating store, dates and terms. In Promotion Hub, save a voucher limit and approve the campaign. Issue a store staff key and share it privately with the authorised till team. Issuing a replacement revokes the prior key for that store. The staff page accepts the shopper code by entry, by the phone's native camera QR link, or through in-app scanning on devices with browser QR support.

A shopper claims on the offer page and has up to 10 minutes to show the code. Johannesburg midnight at the end of the campaign caps the final hold. A staff member must explicitly confirm redemption. Retries return the same receipt, and another attempt on an already-used code is shown as already redeemed. Expired holds release capacity automatically for subsequent claims. The weekly report and CSV show claims and staff-confirmed redemptions by placement.

Run `TEST_REDIS_REST_URL=<local Redis REST bridge URL> npm test` to include the live concurrency and lifecycle integration tests. The bridge accepts Redis command arrays over HTTP and returns an Upstash-compatible result object. Use a disposable Redis database for this test.

## Staff accounts, directory and launch handover

Promotion Hub supports a named-account rollout. Use a preview deployment with a separate Redis database where possible. If you reuse the project database, give the preview its own `PROMOTIONS_PREVIEW_NAMESPACE` so it cannot share campaign, account, directory, audit or voucher records with production.

1. Set `PROMOTION_NAMED_ACCOUNTS=1` and a randomly generated `PROMOTION_BOOTSTRAP_KEY` in the preview scope. Configure Redis and a separate `PROMOTION_ADMIN_KEY` as described above. The admin key is still needed by the service configuration. Named mode rejects shared marketing keys, legacy retailer invite tokens and shared till keys.
2. Deploy the upgrade branch as a Vercel Preview. Set `STUDIO_URL` to that deployment's URL, then create the first marketing account with a unique ID. Use the existing authenticated preview access mechanism if the preview is protected.

   ```sh
   read -rs -p 'Preview bootstrap key: ' STUDIO_BOOTSTRAP_KEY
   curl --fail-with-body --silent --show-error "$STUDIO_URL/api/studio" \
     -H "Authorization: Bearer $STUDIO_BOOTSTRAP_KEY" \
     -H 'Content-Type: application/json' \
     --data '{"action":"bootstrap","id":"marketing-lead","name":"Marketing Lead"}'
   unset STUDIO_BOOTSTRAP_KEY
   ```

3. Give the returned personal access code privately to the account holder. After confirming access, remove the bootstrap key from the environment and redeploy. Use **Staff access** in the Studio to issue individual retailer and marketing accounts. Reissuing or disabling an account invalidates its existing sessions. Keep at least two named marketing accounts so either can recover access for the other. Retailer accounts can submit and redeem for their assigned store. Marketing can edit listings, manage campaigns and review activity.
4. In **Directory & hours**, edit an existing listing by its stable ID or update centre hours. A unit change suppresses the app's route and pin for that store until a verified map update is released. The reference map artwork can still show historical labels. The activity screen displays the latest 50 changes. The service retains up to 2,000 recent audit events in Redis. Set an agreed export process if longer retention is required.
5. Run `npm test`, `npm run build` and the Redis integration suite before promoting. On a physical iPhone and Android phone, open Promotions, change filters, save an offer, open its map and test the 2D fallback. Walk each proposed entrance-to-store route before printing signs. Have each participating retailer run a test claim, scan or enter the code, confirm at the till, and verify repeat attempts show it was already redeemed. Record which devices, entrances, units and retailers signed off.

Proposed ownership for Newmarket to confirm before launch:

| Owner | Responsibility |
|---|---|
| Newmarket marketing | Verify tenant listings, trading hours, campaign terms and approvals. Provision staff access. |
| Tenant leads | Verify store-specific details and confirm till redemption is ready. |
| Newmarket IT | Own or approve the Vercel and Redis accounts, production domain, access control, data retention and restore arrangements. |
| App maintainer | Own the deployment checklist and release notes. Configure uptime checks for the public app, `/api/directory` and `/api/campaigns`, and agree where runtime alerts go. |

For rollback, record the prior Ready deployment before promoting a release. In Vercel, roll back or reassign the production alias to that deployment, then check the homepage, directory and public campaign API. Redis records are independent of deployment rollbacks. Restore data separately from an approved backup after checking the effect on live campaigns and vouchers. An older deployment can use legacy staff permissions, so check its auth behaviour before reverting after named access is live.

The initial named marketing account is created explicitly through the bootstrap endpoint. Bootstrap succeeds only while the account store is empty; remove the bootstrap key after provisioning. Ordinary builds never create accounts or write to Redis.

Shopper responses contain an image URL for an uploaded cover. The JPEG is fetched
separately from the campaign image route. Draft images remain in the authenticated
Studio response until the campaign is approved and reaches its start date.

## 2026 brochure and exhibitions

The 2026 Building Brochure is linked from the mall property profile. The app’s
brochure routes expose its site plan, access approaches, courts, catchment maps,
photographs and reference directory. Reference units remain separate from the
live directory. The site plan can be downloaded for offline use. Court QR codes
open that court’s reference location. Use the final approved public URL for
permanent signs and check placements and walking routes on site first.

Open **Exhibit at Newmarket** on the shopper app and **Exhibition enquiries** in
Promotion Hub. Device previews use a sample enquiry and a sample public event in
the same tab. Shared enquiries require named accounts and Redis. Set
`EXHIBITIONS_LIVE=1` only in the intended environment after the mall confirms who
handles enquiries, approved rate and contract policies, and the data retention
arrangements. A shared Vercel preview also requires an isolated promotion
namespace and separate named staff setup. Each request records preferred dates.
Marketing checks availability, enters an approved quote and records contract
receipt before marking the reservation confirmed. Confirmed date ranges for the
same court cannot overlap. Setup requires payment and contract to be recorded
and public event publication also requires a title and description. The public
event API serves those public fields and the location and dates. Booking ranges
are inclusive in Johannesburg. Exhibition staff actions join the Studio audit.
