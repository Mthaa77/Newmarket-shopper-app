# Operations runbook

Use this guide with the [handover checklist](HANDOVER.md) and [security procedures](../SECURITY.md). No step in the normal build writes to Redis. Deployment, data restoration and account provisioning are separate actions.

## Release branches

- `main` carries the production source. Treat a push to this branch as a release. Confirm the GitHub checks on a candidate first, then match the Vercel production alias to the exact commit.
- `preview/newmarket-hub-demo` has branch-scoped presentation settings. Update it only with reviewed commits that include its existing history. Never transfer preview credentials or demo data to production.
- `maintenance/newmarket-handover` preserves the engineering review baseline. Use a new branch for further changes. Open a pull request to run the [full workflow](../.github/workflows/checks.yml).

## Environments and configuration

Local development and GitHub checks use Node.js 24. The Vercel project reported Node.js 26 at the demo release. Vercel builds the repository root using `npm ci --include=dev --ignore-scripts` and `npm run build`. Static files come from `dist/`. Functions live in [api](../api). Preserve the headers and both rewrites in [vercel.json](../vercel.json). When self-hosting, run the Express server behind HTTPS with the original Host preserved. The static directory alone cannot provide staff services.

| Setting | Where and why |
| --- | --- |
| `VERCEL_ENV` | Vercel supplies `preview` or `production`. Locally, use `preview` for a packaged shopper build. |
| `NODE_ENV` | Locally, `production` selects built files. Source development uses the default. |
| `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` | Preferred complete HTTPS REST pair. Use a dedicated database with writes and Lua support. |
| `KV_REST_API_URL` and `KV_REST_API_TOKEN` | Alternative complete REST pair. If both pairs exist, Upstash wins. A read-only token or generic Redis TCP URL is insufficient. |
| `PROMOTION_ADMIN_KEY` | Server-only, unique per environment. Generate at least 32 random bytes and keep them in a secrets manager. The service uses this value for keyed operations even with named accounts. |
| `PROMOTION_NAMED_ACCOUNTS` | Set to `1` for staff previews. Keep `1` in production for clarity and compatibility with earlier builds. This release always requires named staff in production. |
| `PROMOTION_BOOTSTRAP_KEY` | Temporary independent secret for the first account on an empty deployment only. Remove and redeploy immediately after provisioning. |
| `PROMOTIONS_PREVIEW_NAMESPACE` | Shared previews only. Use 1–40 lower-case letters, digits and hyphens, unique to the environment. The presenter configuration requires the narrower pattern in the [demo guide](HUB-DEMO.md). |
| `NEWMARKET_PRESENTER_HASH` | Protected presentation branch only. Never copy the presenter code or digest into production. |
| `PROMOTIONS_PREVIEW_FIXTURES` | `1` selects local device examples outside production. Omit for shared storage and production. |
| `EXHIBITIONS_LIVE` | Leave unset unless the centre approves real enquiries, handling procedures, rates and retention. Setting `1` enables that workflow with live storage and named staff. |
| `GOOGLE_MAPS_BROWSER_KEY` | Optional, intentionally returned to browsers. Restrict by site referrer and API. The legacy `VITE_GOOGLE_MAPS_API_KEY` is a fallback. Without a key use the public arrival views. |
| `VERCEL_PROJECT_PRODUCTION_URL` and `VERCEL_URL` | Platform hostnames used for share metadata. Keep the final public domain and certificates current. |

An unconfigured preview builds the packaged directory. It can work without a working Hub. A production build stops on missing storage configuration, non-HTTPS storage, active device fixtures, a preview namespace or a presenter digest. Validation checks configuration shape only. Verify provider connectivity independently.

**Existing deployment.** A legacy variable named `PROMOTION_INITIAL_STAFF` was listed in production during the handover. The deployed build did not call the old provisioning helper. This revision removes that unused file. Confirm two authorised named administrators have working access and review rollback dependencies before retiring the stale variable. No hosted variables have been altered by this handover.

## First marketing account on a new installation

Skip this procedure for the existing production account store. Do not reset Redis to regain access. Presenter logins initialise sample accounts and therefore need a different namespace from an empty bootstrap test.

1. Confirm the intended hostname, protected access and empty account store with IT. Add a fresh `PROMOTION_BOOTSTRAP_KEY` in the appropriate server scope and build that deployment.
2. From the approved administrative workstation use a private HTTPS client with history and request tracing disabled. POST to `/api/studio` with an `Authorization` header of `Bearer <temporary bootstrap key>` and `Content-Type: application/json`. Use a unique lower-case ID and the account holder's approved name. The following body is an example for a disposable installation.

   ```json
   {
     "action": "bootstrap",
     "id": "marketing-lead",
     "name": "Marketing Lead"
   }
   ```

3. Transfer the returned personal code once through the approved secret channel. Keep it out of scripts, chat transcripts and tickets. A 409 means the one-time setup could not run. Check for an existing account before proceeding.
4. Have the holder sign in privately via **More → Promotion Hub → Staff sign-in**. Remove the temporary key and redeploy. Retire any reachable build that retains the temporary configuration.
5. Have the lead issue a second named marketing administrator in **Staff access**. Confirm both accounts can sign in independently. Issue one retailer identity per authorised staff member for the correct store. Verify changes in **Activity**.

For recovery, verify the employee's identity independently. A second administrator can reissue a personal code or disable an account. An eight-digit pairing code is for temporary access. If every marketing account is unavailable, escalate to the verified infrastructure owner for controlled recovery. Bootstrap does not reopen on a populated store.

## Release procedure

1. **Record the baseline.** Note the production alias, deployment ID, exact commit, environment scopes and working rollback target. Check the configured production branch in Vercel. Confirm the candidate includes the live changes. A merge to a connected production branch may trigger deployment.
2. **Validate the candidate.** Use a clean checkout and follow [the checks](../CONTRIBUTING.md). Resolve failing tests or configuration before release. Review lockfile, hosting rules, permissions, asset rights and any changes to Redis records.
3. **Test an isolated preview.** Keep preview protection enabled. Use a dedicated test database, unique namespace and distinct keys. Test an ordinary named staff account as well as shopper access. Walk through approval, withdrawal, an expired pass and duplicate confirmation using samples. Verify a branch cannot see another retailer's queue.
4. **Prepare recovery.** Confirm the approved Redis snapshot and last restore rehearsal with IT. Verify backup access in isolation. Record outstanding holds and bookings if changing their data format. Never restore test records into the live store.
5. **Release with approval.** Build the reviewed SHA using production settings. Do not reuse the demo's compiled files. Check the Vercel build reaches Ready and the public alias resolves to that exact deployment. Staff must sign in again on the first release of the host-only cookie.
6. **Verify live reads.** Check the public homepage, directory, promotions and staff sign-in in a clean browser. Confirm there is no presenter tab or sample campaign. With a designated staff member, confirm their assigned workspace and sign out. Keep demonstration writes out of production.

### Read-only checks

Set `APP_URL` to the approved production origin. These commands report status only and supply no account credentials.

```sh
APP_URL=https://mall-at-newmarket-shopper.vercel.app
for path in / /sw.js /manifest.webmanifest /api/directory /api/campaigns '/api/studio?session=1'
do
  printf '%s ' "$path"
  curl --silent --show-error --max-time 15 --output /dev/null --write-out '%{http_code}\n' "$APP_URL$path"
done
```

Expect 200 for each configured route. Also check the browser's response types. A sign-in HTML document is not a healthy JSON API. Confirm the catalogue is in live mode, the anonymous session has no account, and the Studio response has no presenter access. Check headers on `/` and `/sw.js`. Enquiries can be deliberately disabled and should be monitored separately.

## Diagnose and roll back

| Symptom | Check first | Action |
| --- | --- | --- |
| Shopper shell works, Hub missing | Deployment target, public catalogue mode and staff configuration | Confirm the intended environment, HTTPS REST pair and `PROMOTION_ADMIN_KEY`. Rebuild after configuration changes. |
| Sign-in loops | Correct domain, HTTPS, site permissions, account status and expiry | Use one host. Check the named ID and personal code with an administrator. Observe the 15-minute failed-attempt window. |
| Data seems stale | Network state, deployment ID, board pause and service worker | Reconnect, finish forms, close other tabs and refresh. Public anonymous CDN hints are 10 seconds for campaigns and 30 seconds for the directory. |
| Offer missing | Status, start and end in SAST, branch and filters | Check the exact record before editing it. A 409 calls for a fresh read. |
| Repeated 5xx or data integrity concern | Function logs with redaction, Redis availability, recent releases | Stop the rollout. Alert the on-call owner. Reconcile active passes and booking changes before any restore. |

For a code regression, use the recorded Vercel rollback target after checking it supports the current permissions, cookies and record formats. Verify the public alias, repeat the read checks and check an existing installed client. An older release can recognise old session cookies. Review active sessions and revoke affected accounts before rolling back authentication changes. A code rollback does not undo Redis writes. For a data incident, restore a snapshot into an isolated database first, compare records, obtain IT and business sign-off, and reconcile newer claims before cutover. Record the incident owner, times, scope and disposition in the private change record.
