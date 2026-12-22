# Newmarket Promotion Hub

This branch is a protected Vercel preview for Mall at Newmarket in Alberton. The presenter code and any temporary Vercel access link are delivered separately. Keep them out of the repository, slides, analytics, support tickets and URLs.

## A five-minute walkthrough

1. **Start with the shopper.** Open `/#/home`, then **More → Promotion Hub**. Offers also has a Hub shortcut. `/#/studio` goes straight to sign-in. For a walk-through without credentials, use **Explore centre readiness**. It contains public listing data only.
2. **Start as a retailer.** Choose **Presentation → Retailer**, paste the private presenter code and choose **Open demo**. The Mugg & Bean team sees Shop 36, its own offers and its own weekly results. Submit an offer using the lunch template. Adjust the title so you can identify this run.
3. **Review it with the centre.** Switch to marketing and find the title in **Campaigns**. Send it back for clearer terms, switch back to the retailer and revise it, or go straight to approval. Approve and feature it. A scheduled campaign appears on its first day in South African time. Only one campaign is featured at a time.
4. **Return to Offers.** Save the offer, open the store on the map or add it to My Visit. Find **Coffee for two** and claim a Weekend Pass. Choose **Open demo till**. Check the prefilled code and confirm once. A second device can also use the code manually. Check the receipt, choose **Check shopper pass** and check its status. The hold lasts up to ten minutes and ends when the offer closes. A repeated confirmation cannot count as a second redemption.
5. **Close on results.** Choose **Open live results** on the verified pass or open **Live results** in marketing. Select **Present**. Open a shopper offer in a separate browser profile with preview access and watch the count change. Choose a single campaign to focus the board. Exit with **Exit** or Escape. Open **Reports** for the seven-day breakdown and CSV.

### Other routes worth showing

- **Staff access.** Issue a fictional retailer account. After verifying the person, issue a one-time code. Use a different browser profile with preview access for **Staff sign-in**, enter the ID and code, then disable the account in marketing and reload the retailer profile. Never use real staff data in this environment.
- **Links & QR codes.** Generate a labelled placement, optionally associate an entrance and open it in a browser with access. QR images contain the placement address. Vercel protection still applies to each device.
- **Exhibitions.** Open a sample court request. Review the quote and dates. For the sample only, mark contract and payment, choose Confirmed, tick **Publish in What’s On**, save and open the shopper event. The preview accepts no real enquiry. It cannot collect payments or reserve a physical court. Open the sample in **Things to do**, show its court on the map and download an all-day calendar file. The entry retains the demo label.

### Rehearsal and recovery

- Vercel’s project access check and the app’s staff session are separate. Unlock the same preview hostname on each device. Start the presentation shortly before the meeting. Use **Sign out** when finished.
- The two presenter roles share a two-hour session. Switching rotates the cookie without extending the deadline. Tabs on one browser profile share identity. Use independent profiles for different simultaneous roles. A one-time staff code lasts ten minutes and works once. Named staff sessions last up to eight hours.
- Examples are created once per isolated namespace on the first presenter login. They include three initially active offers, a scheduled offer and a submission. Dates move with the first rehearsal, then stay fixed. A new sign-in preserves edits and results. If an example has ended, create a new dated campaign. For a repeat pass demonstration, use a fresh shopper profile or configure another approved pass campaign. Reusing the same code shows the prior redemption.
- If disconnected, the board keeps the last reading and its time. Reconnect and refresh. The directory can use its saved snapshot. Approval, account and redemption actions need the server. Use the illustrated walkthrough as an offline fallback.
- All offers, passes, booking information and staff examples in this preview are for demonstration. No tills, messaging providers or payment systems are connected. Board totals count actions on currently active offers since midnight SAST. Repeat opens count. Reports include seven calendar dates and may include inactive campaigns. Neither view measures unique people, transactions or revenue.

## Audit and comparison

The initial inspection used public shopper routes only. The implementation checks used isolated test storage and a protected preview.

| Observation | Design decision | Evidence to check |
| --- | --- | --- |
| A staff member had to discover the App section inside More. | Put Promotion Hub on More and Offers. Separate presentation access from personal staff sign-in. | On a narrow screen, the menu opens sign-in directly. Signing out removes the role and the return shortcut. |
| Empty campaign storage left a presenter with retailer website links. | Keep those links as a fallback. Add labelled, time-bound sample offers to a dedicated shared preview. | An unapproved or future offer stays out of shopper search. An approved active one appears on the home rail and Offers. |
| Accounts, queue, vouchers and results had separate paths. | Load a role-scoped workspace. Retailers receive their store’s queue and totals. Marketing sees reviews, reports and account controls. | Switch roles while a slow dashboard request is in flight. A late response cannot restore the previous role. |
| A review needed a clear path back to the retailer. | Return terms for changes and preserve the campaign ID across resubmission. | Test a revision conflict, repeated submit, feedback, correction, approval and feature. |
| A presenter needed to show what changed after a shopper tap. | Show current active offers, today’s counts, time of last refresh and the weekly report. | Pause, open an offer in another session, refresh, then resume. Confirm a pass twice and count one redemption. |
| A real enquiry is inappropriate during a sales demo. | Use one server-made example per court and flag sample events. | Reject public enquiries and conflicting confirmations. Publish a reviewed example to What’s On. |

### Sources and local choices

- [Mall at Newmarket](https://www.mallatnewmarket.co.za/) and the [centre brochure](https://moolmangroup.co.za/wp-content/uploads/2026/08/7385-MALL-AT-NEWMARKET-BROCHURE-2026-V5.pdf) provide centre context and court information. Sample prices are illustrative. Confirm availability, retailer terms, individual hours and commercial rates with management before any public campaign.
- [Canal Walk offers](https://canalwalk.co.za/offers) and [Mall of Africa](https://mallofafrica.co.za/) informed the focus on discovery by retailer and visit purpose. Newmarket connects search, deadline, entrance, store and saved visit in the same flow.
- [Stockland’s retailer guide](https://www.stockland.com.au/globalassets/retail-towncentres/common/stockland-retailer-offer-portal_retailer-user-guide_feb2025.pdf), [Westfield’s Marketing Hub](https://www.scentregroup.com/business-solutions/retail-services/marketing-hub) and [Simon’s submission guide](https://assets.simon.com/content/businesspdfs/digital_submission_guide_june_2024.pdf) informed the retailer-to-centre review, dated publication and trackable placement workflow. The demo does not distribute campaigns to third parties.
- [OWASP authentication guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) and [web.dev sign-in form practices](https://web.dev/articles/sign-in-form-best-practices) informed the error messages, attempt limits, field semantics and ability to paste credentials.

### Trading hours and data quality

Ten branch pages supplied regular hours for this preview on 22 December 2026. The public [Mugg & Bean listing](https://locations.muggandbean.co.za/restaurants-MallatNewmarket-MuggBeanNewMarket) confirms Shop 36 and its later Friday close. [Food Lover’s Market](https://foodloversmarket.co.za/stores/gauteng/food-lovers-market-newmarket) supplies the supermarket hours. [Bargain Books](https://bargainbooks.co.za/stores/mall-at-newmarket) lists festive changes through 2 January 2027. See [the full source list](../lib/branch-schedules.js) for the other retail and dining branches. Publicly listed schedules are a dated reference. They do not indicate actual occupancy or open-door status.

The public preview API supplies these schedules only when a branch has no centre record. It never writes them over an editor’s changes. **Directory & hours** supports seven individual days, separate public holiday hours, closures and date exceptions. A blank field is unconfirmed. The shopper profile links to the original branch listing when it provides the hours. Marketing can resolve a specific retailer request at the same time as publication. A newer request blocks a stale review. The offline snapshot validates both older three-field schedules and the new fields, with live status disabled offline.

## Engineering notes

The branch uses the project’s Redis REST service with a separate key namespace. This is logical separation within the service. For a real rollout use an independent store and approved staff identities. Preserve deployment protection and keep the following configuration scoped to the preview branch.

- Require `VERCEL_ENV=preview`, named accounts (`PROMOTION_NAMED_ACCOUNTS=1`), a distinct `PROMOTION_ADMIN_KEY`, a valid Redis connection, and a unique `PROMOTIONS_PREVIEW_NAMESPACE` matching `^showcase-[a-z0-9-]{3,30}$`. Set `NEWMARKET_PRESENTER_HASH` to the lowercase SHA-256 digest of a randomly generated, high-entropy presenter secret. Never use a human password for this field. The raw secret belongs in private delivery only.
- `lib/showcase.js` gates both fixed roles. Redis inserts missing samples without overwriting existing ones. `lib/studio-access.js` checks the active account and its credential version on each authenticated request. Server-side sessions use Secure, HttpOnly, SameSite=Strict cookies. Pairing codes are bound to the account version, consumed atomically and excluded from audit records. Changing or disabling an account ends access. The preview presenter can administer demonstration accounts. Treat the code as privileged.
- `GET /api/studio?workspace=1` supplies the authorised workspace. `GET /api/studio?results=1` is marketing-only. Reports and current counts each read a single Redis snapshot. Results update every ten seconds only while visible and stop after thirty minutes until resumed. Staff endpoints and private artwork are excluded from public caches.
- Keep presentation credentials and the showcase namespace out of production. Rotate the digest and deploy a new protected preview to replace the code. Restrict or retire any older preview URLs independently. Use a new isolated namespace for a clean dataset. No automated reset deletes previous work.

### Verification

Use Node.js 20+, the project dependencies, local Playwright with Chromium and WebKit, OpenSSL, and a disposable Redis instance behind a **loopback-only** Redis REST bridge. Set `TEST_REDIS_REST_URL` to that local HTTP endpoint. Do not point any test at hosted data. Playwright is optional for the app itself. `CHROMIUM_PATH` can select a system browser.

```sh
npm test
npm run test:integration
npm run test:hub
VERCEL_ENV=preview npm run build
npm run test:shopper
npm run build
npm run test:e2e
```

Run these commands in order. Browser suites build or consume different versions of `dist/`. The Hub suite generates an ephemeral localhost TLS certificate and separate Redis namespaces for each browser. It covers authentication, a delayed role switch, campaign revision and publication, a shopper claim, a till receipt, a second shopper on the results board, a sample exhibition with a calendar export and map, a retailer listing correction and account revocation. Browser emulation and automated accessibility checks do not establish physical-device, camera or assistive-technology compatibility.
