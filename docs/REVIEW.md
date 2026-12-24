# Engineering review · 24 December 2026

The baseline was the live commit `c7b12cb`. This review covers application configuration, staff sessions, handler contracts, public build contents, dependency advisories, developer tooling and local behaviour. It is a defensive code and release review. No active testing was performed against production accounts or third parties.

## Changes and checks

| Observation | Change in the handover branch | Verification |
| --- | --- | --- |
| Shared-key behaviour depended on a deployment flag. | Production requires named staff. Preview compatibility remains separate. | [Campaign tests](../test/live-promotions.test.js), [policy tests](../test/security-policy.test.js) |
| A change of staff authority could overlap an in-flight administrator action. | Redis checks the issuing account again during staff updates and one-time code issuance. | [Staff transactions](../test/staff-and-directory.test.js), including competing disable requests |
| Different handlers checked request origin and shape at different stages. | Common pre-storage checks cover methods, origin, Fetch Metadata, JSON objects, media type and size. Express returns generic parser errors. | [Request and response checks](../test/security-policy.test.js) |
| Session cookies and stored session validation needed a consistent scope. | Host-only cookies, strict account matching, role checks and finite expiry. Existing staff sign in once again. | [Hub browser checks](../tools/hub-smoke.mjs), [policy tests](../test/security-policy.test.js) |
| The previous shopper generated a QR by requesting an image with its pass code in the query. | Render on the phone. Preserve the previous image endpoint for installed clients. | [Pass tests](../test/weekend-passes.test.js) and the browser check for no QR image request |
| Browser policy differed between hosting, local rehearsal and cached preview HTML. | Share Vercel headers, move script execution into local modules, remove the walkthrough base tag and retain static headers on cached preview assets. | [PWA tests](../test/pwa.test.js), [3D smoke](../tools/map-smoke.mjs), offer share navigation |
| Source copies, design screenshots and review footage were in the deployment tree. | Limit standalone source copies to the two data modules, publish runtime assets only and keep evidence in Git. | [Build inventory](../tools/check-handover.mjs) |
| Redis and browser checks relied on setup outside the repository. | Lock Playwright and the Redis client as development dependencies. Use a temporary Redis process, isolated test settings and a local HTTPS rehearsal. | [Test runner](../tools/integration-runner.mjs) and [workflow](../.github/workflows/checks.yml) |

The extracted source startup check also caught a development route ordering issue. Express now bundles the QR dependency before serving static modules. A WebKit run showed a later dashboard response could reset a selected chart. [Dashboard refresh](../src/hub-connection.js) now reads the metric after the response and restores chart focus. The browser suite delays that response to reproduce the timing on every run.

## Evidence and limits

The clean Linux checkout used Node 24, npm, Redis, OpenSSL, Chromium and WebKit. All 101 Node tests passed with Redis enabled and no skips. The npm advisory report returned zero known advisories on the reviewed lockfile. Repeat checks before release using [the development guide](../CONTRIBUTING.md). Advisory results change with time and do not cover manually vendored browser assets.

The browser runs used local test records and emulated viewports. They covered both roles, approval, redemption, reports, directory corrections, offline behaviour and share navigation. The separate 3D check uses Chromium software rendering. A physical phone, production Maps credentials, live camera, physical POS or payment provider, live recovery, load limits and formal accessibility or POPIA certification are outside this evidence.

## Remaining decisions

1. The demo release brings the deployed history into `main`. Before subsequent releases, check that the live SHA is an ancestor of the candidate and record the approved rollback target.
2. Confirm the separate-database strategy, source retention, log redaction and restore drills with IT. A shared preview namespace alone is insufficient for independent access or disaster recovery.
3. Retire obsolete setup variables and old preview deployments once the new owners confirm access. Measure installed client adoption before removing the legacy image endpoint.
4. Track upstream updates for the map viewer and Google Maps behaviour. Test the restricted Maps key under the new policy on an approved origin. Keep the public arrival fallback available.
5. Complete the site, device and ownership checks in [the handover](HANDOVER.md).
