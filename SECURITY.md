# Security and data handling

## Reporting and first response

Report suspected issues privately to the Newmarket application owner and IT lead. If the repository has GitHub private vulnerability reporting enabled, use its private channel. The receiving team must record a monitored escalation address, deputy and after-hours route in its internal service directory. Do not put staff codes, contact records, full request URLs, cookies, QR images or production data in a public issue.

Provide the deployment ID, approximate time in SAST, feature, affected role, observed behaviour and a redacted screenshot. For a live concern, restrict the affected feature, preserve restricted audit records, identify the incident lead and notify the organisation's Information Officer for the POPIA assessment. Record containment, decisions, notifications and recovery evidence privately.

## Access model

| Identity | Intended scope |
| --- | --- |
| Shopper | Public listings and offers, personal local plans, eligible pass claims and optional enquiries |
| Named retailer | Own store submissions, listing proposals, summary and till confirmations |
| Named marketing | Centre approvals, staff access, reports, listings, placements and enabled exhibition operations |
| Presenter | Both demonstration roles, including managing sample accounts, only in a specifically configured protected preview |
| Setup operator | Bootstrap of the first marketing account in an empty environment only |

Production always uses named staff. Use a dedicated account per person. Authorise role changes against the staff roster and keep at least two marketing administrators. The account store holds a digest of the generated personal code. Codes are high-entropy generated values, unsuitable for replacement with human passwords without a new authentication design.

- The `__Host-newmarket_studio` cookie is Secure, HttpOnly and SameSite Strict, uses path `/` and has no Domain attribute. Staff sessions last up to eight hours. The server checks expiry, account status, role and credential version. Presenter sessions last two hours. Switching roles rotates the cookie without extending the original deadline.
- Five failed sign-ins within the 15-minute counter window block further attempts until reset or expiry. Personal sign-in uses an account counter. Presentation uses a shared counter. Successful sign-in clears the applicable counter. Do not repeatedly retry a failing code.
- A marketing lead can issue an eight-digit, single-use code after verifying the recipient. It expires in ten minutes. Reissue the personal code or disable the account to invalidate existing sessions. A one-time code alone does not revoke a lost personal code.
- The browser policy in [vercel.json](vercel.json) permits scripts from this origin and named Maps hosts. Inline styles support existing layout and Maps rendering. Frames are limited to this site and the configured Google Maps origins. Camera permission is limited to this origin. Keep policy changes in the shared configuration and retest maps, forms and the offline shell.

## Data inventory

| Location | Data and lifecycle | Owner action |
| --- | --- | --- |
| Browser storage | Saved stops, settings, parking note or photo, pass visitor ID, pass details and a filtered directory snapshot. Local records can outlast a session. | Clear site data on shared devices after use. Sign out first. Clearing the device cannot revoke a server redemption. |
| Session and pairing keys | Opaque session and temporary pairing records with server expiry. | Disable departing staff promptly and review current marketing access. |
| Redis reporting | Daily activity keys expire after 180 days. Lifetime counters and placement records are separate. The audit list keeps up to 2,000 recent entries. | Agree export, access and deletion periods. A capped audit list is not an immutable archive. |
| Redis operational records | Staff identities, campaign artwork, listings, pass state, court contacts, quotes and event details. A hold's validity is different from the storage lifetime. | Define lawful purpose, access, deletion and backup expiry before collecting real information. Restrict enquiry handling to authorised staff. |
| Logs and exports | URLs, server diagnostics, audit entries and downloaded CSVs may identify people or campaigns. | Redact query strings, authorisation headers, cookies, bodies and code images. Restrict retention and recipient access. |

The current client creates the voucher QR locally. Older installations can still use the compatibility image endpoint and send a pass code in a query string. Suppress sensitive query logging at the edge and arrange retirement after the old clients are gone. Browser history and third-party camera apps may retain scanned links. A staff member must verify and confirm every redemption.

## Rotation and recovery

1. **Staff code or session exposed.** A different marketing administrator disables the account or reissues its personal code. Confirm the old session no longer loads the workspace. Review the affected audit interval and reconcile recent claims.
2. **Presenter access exposed.** Restrict the old preview and its share links. Replace the preview digest, create a fresh protected preview and retire previous accessible builds. Use a new namespace when a clean dataset is needed.
3. **Storage or server secret exposed.** Involve IT. Replace credentials in the provider and affected deployment scopes, rebuild, verify reads and supervised writes, revoke superseded credentials and review access. Coordinate changes to `PROMOTION_ADMIN_KEY` with the till team because it also participates in pairing and pass identity. Rotating this key alone does not revoke every session.
4. **Maps browser key exposed outside approved use.** Review referrer and API restrictions, usage and quota. Replace the restricted key if necessary. The browser key is public by design. Server credentials must never be assigned to it.

See [operations](docs/OPERATIONS.md) for deployment gates, error handling and rollback. The [review](docs/REVIEW.md) records the tests and limits of this handover.
