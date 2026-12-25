# Shopper features and source records

This reference describes the bundled data. Confirm current centre information before changing published listings. For deployment settings and access, follow the [operations runbook](OPERATIONS.md).

## Shopper routes

- `#/home` opens the guide. `#/welcome` keeps the introduction available.
- `#/directory/all` searches the full directory. `#/directory/dine` filters to dining.
- `#/plan-trip` accepts names, items and lists. Try `coffee + pharmacy + groceries`. Confirm the choices and save to `#/wander`. Optional shorter orders use estimated map distances and a fixed start. Up to nine distinct stops are optimised exactly. For longer trips a nearest-neighbour heuristic is only offered if it shortens the estimated walk.
- `#/site-plan/stores/woolworths` locates shop 63 on the newer building diagram. `#/navigate/visit` shows a saved trip on the route guide. These maps have different source dates and coverage.
- `#/transport/find-my-car` keeps a bay note and optional photo on the device. The shared trip URL contains only store IDs. The parking screen has a separate, explicit sharing action.

## Directory and visitor information

The packaged directory has 72 listings, including Makro as a separate precinct destination. It was checked against the published directory on 4 December 2026. Missing units and individual opening times are left unconfirmed. Centre hours use South African local time.

The 2026 store plan in `src/site-units.js` simplifies unit outlines from page 5 of the [landlord’s building brochure](https://moolmangroup.co.za/wp-content/uploads/2026/08/7385-MALL-AT-NEWMARKET-BROCHURE-2026-V5.pdf). It links 52 listings. Unit 11 contains two directory entries. The 46 and 32–33 outlines are area references for the overlapping directory ranges, and the labelled car wash and vehicle pod are landmarks. The plan provides no measured access routes.

The locator matches by store name, category or shop number. The interactive G1 map uses the supplied 2026 scene and locally bundled Three.js r160 and OrbitControls. Choose a shop and a gate to preview a route. Switch between 3D and Top to change the camera. The settings menu includes category highlighting, night mode, trees and traffic. The guided tour visits 14 stops. The original 2048 × 1446 reference plan stays available in 2D, offline and when WebGL is unavailable.

The model is an illustration. Building heights, some labels, walking distances and times are estimates. Check posted signs and ask reception about accessible routes or changes. Use the centre-published layout to verify a unit and the arrival page for external driving directions.

Use **Share** beside a selected shop to send the map location. With a route active the link includes the gate. It leaves out saved stops and parking notes. **My Visit** honours the 2D preference and uses the original plan offline or when that plan covers more stops. The planner’s time estimates use the original 2D walking network.

The homepage gallery follows the shopping categories. Open it directly from **More → Discover → Photo gallery**. Swipe, select a thumbnail or use the arrow keys. Open the photo for a larger view and its source credit. Reduced motion disables automatic playback. The 360° entrance guide remains available further down the homepage.

## Arrival and local features

The arrival page opens with a full-width Street View and links each of the five entrance approaches to its own Google panorama. The shared panoramas and road map work without app credentials. To enable the pin-enabled road map and linked split view, set `GOOGLE_MAPS_BROWSER_KEY` on Vercel or in the local server environment and restrict it to the approved site referrers and Maps JavaScript API. The shared Google views also serve as the fallback.

The shopper preview opens official retailer pages when centre campaigns are unavailable. A retailer link does not establish local availability, inventory or pricing. Favourites, visit stops, routine, trail progress and parking stay in the browser. Settings control appearance, type size, motion, the gallery and the default map mode.

The main shopper files are `src/tenants.js` (directory), `src/errands.js` and `src/visit-builder.js` (planning), `src/site-plan.js` and `src/map.js` (maps), `src/views.js` (page content) and `src/app.js` (navigation and state). The shopper shell uses local DM Sans and Playfair Display files with OFL notices in `public/fonts/`. The [category photography](../public/media/discover/CREDITS.md) illustrates activities. The existing centre and licensed brand assets remain distinct.

## Publisher identity

The in-app publisher card and signatures live in [publisher.js](../src/publisher.js) and [publisher.css](../src/publisher.css). The packaged [Carter Digitals mark](../public/brand/carter-digitals.png) comes from [the publisher website](https://carterdigitals.co.za/favicon-96x96.png). Update the pre-cache inventory if the path changes. Loading the mark does not send a visitor request to the publisher. The app credit and the centre wordmark identify separate parties.

The [link preview](../public/brand/newmarket-carter-digitals.jpg) uses the app’s entrance photograph, local fonts and publisher identity. Keep the share dimensions, the image path in the build script and the README banner in sync. Confirm the organisation, domain and release approval before replacing ownership information.

## Public sources

- [Mall at Newmarket website](https://www.mallatnewmarket.co.za/) and [contact and address](https://www.mallatnewmarket.co.za/newmarket-mall-contact-details)
- [Store directory and layout](https://www.mallatnewmarket.co.za/newmarket-mall-store-directory)
- [Moolman Group property profile and history](https://moolmangroup.co.za/portfolio/mall-at-newmarket/)
- `src/media.js` records the original source URLs. Optimised photographs are served with the app and gallery captions link to the original publishers. The supplied reference JPEG is bundled with the app.


## Promotion and visit details

Open `#/promotions` for offers. A placement link associates subsequent interactions in that tab with the placement. The seven-day export uses South African calendar dates and includes staff-confirmed redemptions. Confirm the correct domain, offer dates, participating branch and physical entrance before printing a QR sign.

Shoppers can save a pass and have up to ten minutes to present it. The last hold closes at the end of the final campaign day. Show the QR or enter the code manually. Always confirm the store and receipt on an authenticated retailer device.

## Source maintenance

- [Stable directory records](../src/tenants.js) and [map pins](../src/map-layout.js) share store IDs. Preserve these IDs when trading names change.
- [The brochure reference](../src/brochure-directory.js) reflects the dated landlord material and can differ from the current directory. Record the new source, approval and review date for changes.
- The stored directory can override published records. Verify each branch's weekly hours, public holiday values, exceptions and closures. Leave unconfirmed fields blank. A listing with a changed unit needs a verified geometry update before restoring location guidance.
- [The exhibition workflow](../src/exhibition-records.js) separates private contact and quote details from published event text. The centre must approve rates, contracts, privacy arrangements and staffing before opening online enquiries.
- Retain attribution, font notices and third-party licences. Confirm rights to distribute the photos, map artwork, centre identity and reference materials before transferring them outside the approved team.
