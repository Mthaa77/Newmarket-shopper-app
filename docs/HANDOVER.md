# Newmarket engineering handover

**Release source** · Use [main](https://github.com/Mthaa77/Newmarket-shopper-app/tree/main) for the current release line and [GitHub Releases](https://github.com/Mthaa77/Newmarket-shopper-app/releases) for tagged source. Match the commit to the production deployment in Vercel before changing anything. The [public demo guide](DEMO.md) needs no accounts.

Carter Digitals owns the application, developed in partnership with Sihle Makama. This handover documents operation and maintenance. It does not assign ownership of the app, brands, property, media or provider accounts.

### Historical baseline before the security and demo release · 24 December 2026

| Item | Value recorded at review |
| --- | --- |
| Source | [Mthaa77/Newmarket-shopper-app](https://github.com/Mthaa77/Newmarket-shopper-app) |
| Handover branch | `maintenance/newmarket-handover` |
| Previous source commit | [c7b12cb](https://github.com/Mthaa77/Newmarket-shopper-app/commit/c7b12cbb09e80b6155f0ee92223bc572d2a87f3e) |
| Previous deployment | `dpl_9LPgrpuchz6UnKxMfo5GwJw1Hg6U` on Vercel project `mall-at-newmarket-shopper` |
| Live origin | [mall-at-newmarket-shopper.vercel.app](https://mall-at-newmarket-shopper.vercel.app/) |
| Default branch at review | `main` at `f673233`, 26 commits behind the deployed source |

The release line includes the deployed work through `c7b12cb` and both security handover commits through `fbebec7`. The table records the earlier state for rollback. Do not deploy the former default commit.

## First hour for the incoming maintainer

1. Obtain repository access through the organisation. Fetch the approved release tag, verify the commit with the outgoing maintainer and confirm a clean working tree. For a ZIP handover, verify its checksum and retain the corresponding commit reference.
2. Read [the engineering review](REVIEW.md) and [security procedures](../SECURITY.md). Agree a private escalation channel before requesting access to real records.
3. Follow [development setup](../CONTRIBUTING.md). Open the local app, find Mugg & Bean, save the store and check the site plan. Confirm a fresh install needs no shared credentials.
4. Run `npm run check`, `npm audit --audit-level=high` and `npm run test:browser`. Keep the results with the release record. Browser tests replace `dist/`. The release platform must build from Git.
5. Trace one complete change using [the architecture guide](ARCHITECTURE.md). In a protected, isolated environment rehearse the [Promotion Hub walkthrough](HUB-DEMO.md). Confirm the server records the redemption only once.

## Transfer checklist

These are acceptance tasks for the receiving organisation. No ownership, payment details or legal authority transfer with the files.

| Accountable function | Evidence to record privately |
| --- | --- |
| Engineering lead | GitHub organisation owner and deputy, release branch, review rules, build checks, service owners and support hours |
| IT administrator | Vercel project owner, billing, DNS registrar, domain and certificate access, MFA, deployment protection and access revocation plan |
| Data administrator | Redis owner, region, capacity limits, backup schedule, tested restore, approved recovery targets and separate environment credentials |
| Centre marketing | Two active named marketing administrators, retailer-to-store roster, publishing approver, source dates and reporting recipients |
| Operations and tenant leads | Entrance and unit verification, festive hours, court availability and rates, in-store process and device sign-off |
| Information Officer | Privacy notice, purposes, retention periods, export permissions, processor agreements and incident contact |
| Brand owner | Rights to the wordmark, photos, reference drawings, fonts and marketing material. Retain licence and source records. |

Provision named users through each provider. Prefer invitations and individual MFA over sharing account passwords. Rotate inherited credentials through an approved secret manager after confirming the new owners can recover the services. Remove departing access only after the incoming team verifies control.

## Acceptance before public release

- [ ] Verify real branch hours, unit numbers, directions and accessible routes with centre staff. The illustrated maps do not establish safe or step-free access.
- [ ] On a physical iPhone and Android phone, check an installed update, offline directory, reconnection, keyboard navigation, screen reader output, dark mode and reduced motion.
- [ ] Test public arrival views, restricted Maps key if enabled, camera permission denial, manual code entry, scanner, hold expiry and duplicate confirmation at a test till.
- [ ] Confirm staff can sign in again after the host-only cookie change. Confirm another branch cannot view its queue. Verify a disabled user loses access.
- [ ] Confirm the client approves privacy, support and data handling. Leave live enquiries disabled until the relevant owners sign off.
- [ ] Rehearse [release and rollback](OPERATIONS.md), record the last known good build and confirm restore evidence. Agree the verified upstream commit before updating the default branch.

Record the release SHA, deployment ID, date and time in SAST, approver, outstanding issues, rollback owner and next review date in the team's private release log. Never attach credentials or unredacted staff details here.
