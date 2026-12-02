# Mall at Newmarket

An independent, mobile-first shopper app preview for Mall at Newmarket in Alberton. It includes an overview, a searchable mall directory, a shop locator linked to the published layout, visitor information, and a locally saved visit list.

## Run locally

Requires Node.js 20 or newer and Python 3 for the static development server. Run `npm ci` before testing or building. The static preview runs without environment variables.

```sh
npm test
npm run build
npm run dev
```

Open http://localhost:4173. The Vercel deployment builds with `npm run build` and serves `dist/`. Hash routes support direct links on static hosting.

## Directory and visitor information

The directory adapts 71 mall and associated listings from the supplied November 2026 research, using the mall’s published directory as the recorded source. Makro is a separate precinct property and is excluded. Unit and public phone fields reflect the supplied records. Missing units are shown as unavailable. Centre trading hours are published hours. Individual retailers may have different schedules.

The locator matches by store name, category or shop number. The interactive 3D experience uses the supplied Mall at Newmarket HTML scene, with locally bundled Three.js r160 and OrbitControls. It includes a top-down camera, entrance route previews, a tour and model controls. The in-app store locator and scene synchronise confirmed matches between the current directory and reference geometry. The original 2048 × 1446 plan stays available in 2D and when WebGL is unavailable. Historical labels, building heights and walking routes are reference information. The map links to the centre-published layout and the arrival page links to external road directions.

## Preview features

Offers, notification content, profile and rewards are demonstrations. Favourites, the Wander List and a parking note persist on the device. Shopper imagery uses real Newmarket photography and published retailer imagery. Listings without a verified image use text-led cards. The home gallery links each scene to a shopper task. It includes a looping carousel, thumbnail navigation and a full-photo viewer. Settings at #/settings store navigation colour, text size, reduced motion, autoplay and the default map view in the current browser. The wordmark is a prototype design. No server, live parking, authentication or indoor positioning backend is required.

`src/tenants.js` contains the directory records. `src/data.js` manages shopper data and search. `src/map.js` contains the locator. `src/ui.js` holds reused UI components. `src/views.js` composes pages, `src/app.js` handles navigation and device state, and `src/style.css` defines the responsive navy and sky-blue design and self-hosted Bricolage Grotesque and Manrope, with their Open Font Licences in `public/fonts/`.

## Public sources

- [Mall at Newmarket website](https://www.mallatnewmarket.co.za/) and [contact and address](https://www.mallatnewmarket.co.za/newmarket-mall-contact-details)
- [Store directory and layout](https://www.mallatnewmarket.co.za/newmarket-mall-store-directory)
- [Moolman Group property profile and history](https://moolmangroup.co.za/portfolio/mall-at-newmarket/)
- `src/media.js` records the original source URLs. Optimised photographs are served with the app and gallery captions link to the original publishers. The supplied reference JPEG is bundled with the app.

## Promotions and My Visit
Open #/promotions for campaigns and #/studio for the marketing workspace (also accessible from More). Static hosting runs the labelled device-only preview. In preview mode marketing can submit, approve, feature and withdraw campaigns in the same browser. Shared retailer links require live mode to collect submissions from other devices.

For shared publication, connect an Upstash Redis database to the Vercel project. Confirm that the Production environment has `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (or the `KV_REST_API_URL` and `KV_REST_API_TOKEN` pair). Add a long, random `PROMOTION_ADMIN_KEY` as a server-side environment variable and redeploy. A configured app returns `mode: live` from `/api/campaigns`. An incomplete configuration reports a service error so staff cannot mistake a device-only draft for a shared submission.

Use the marketing key at #/studio to review submissions and generate store-specific submission links. Rotating the marketing key invalidates existing retailer links. Approved dates are inclusive in Africa/Johannesburg. Shares at /p/:id render promotion metadata. Shoppers can retain plans, offers and favourites on their device. Sample promotions are labelled as previews. Existing cover keys resolve to real Newmarket photographs.

### Promotion Hub

Open `#/studio` for the campaign queue, creation and draft editing, approvals, tracked links, Weekend Pass setup, reports, wayfinding signs and retailer invites. Shared previews offer a clearly labelled demo campaign that uses preview storage. Creating the demo more than once opens the existing example.

### Campaign links, reports and wayfinding

In Promotion Hub, approve a campaign and create a placement for each poster, counter or WhatsApp campaign. The studio generates a shareable link and downloadable QR code. Add a published entrance as a starting point when the placement has a known location. A tagged landing associates subsequent campaign actions in that tab with that placement. Weekly reports cover seven Johannesburg calendar dates and can be filtered by campaign and downloaded as CSV. Counts describe interactions. Date-based counts start when the feature is deployed, and daily records are kept for 180 days.

Wayfinding signs route to an entrance on the published layout. Confirm routes on site before using printed signs. Points such as information desks need a confirmed position on the layout before they can be added.

For a shared Vercel preview, set `PROMOTIONS_PREVIEW_NAMESPACE` and a separate `PROMOTION_ADMIN_KEY` for the preview branch. The Redis REST credentials can be reused because all of that preview's campaign, placement and analytics records use the preview namespace. With no namespace or `PROMOTIONS_PREVIEW_FIXTURES=1`, Vercel previews use device-only fixtures. Leave the weekly report in manual export mode until recipients and a delivery channel are agreed.

### Newmarket Weekend Pass

Create a campaign with the participating store, dates and terms. In Promotion Hub, save a voucher limit and approve the campaign. Issue a store staff key and share it privately with the authorised till team. Issuing a replacement revokes the prior key for that store. The staff page accepts the shopper code by entry, by the phone's native camera QR link, or through in-app scanning on devices with browser QR support.

A shopper claims on the offer page and has up to 10 minutes to show the code. Johannesburg midnight at the end of the campaign caps the final hold. A staff member must explicitly confirm redemption. Retries return the same receipt, and another attempt on an already-used code is shown as already redeemed. Expired holds release capacity automatically for subsequent claims. The weekly report and CSV show claims and staff-confirmed redemptions by placement.

Run `TEST_REDIS_REST_URL=<local Redis REST bridge URL> npm test` to include the live concurrency and lifecycle integration tests. The bridge accepts Redis command arrays over HTTP and returns an Upstash-compatible result object. Use a disposable Redis database for this test.
