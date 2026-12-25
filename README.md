[![Mall at Newmarket shopper app by Carter Digitals](public/brand/newmarket-carter-digitals.jpg)](https://mall-at-newmarket-shopper.vercel.app/#/welcome)

# Mall at Newmarket

[![Newmarket checks](https://github.com/Mthaa77/Newmarket-shopper-app/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/Mthaa77/Newmarket-shopper-app/actions/workflows/checks.yml?query=branch%3Amain)
[**Open the app**](https://mall-at-newmarket-shopper.vercel.app/#/welcome) · [**Demo guide**](docs/DEMO.md) · [**Release notes**](https://github.com/Mthaa77/Newmarket-shopper-app/releases) · [**Engineering handover**](docs/HANDOVER.md)

An independent shopping guide for Mall at Newmarket in Alberton, South Africa. **[Carter Digitals](https://carterdigitals.co.za/)** owns the app and developed it in partnership with **Sihle Makama**. The [shopping centre](https://www.mallatnewmarket.co.za/) publishes official visitor information.

## Try it on your phone

<a href="https://mall-at-newmarket-shopper.vercel.app/#/welcome"><img align="right" width="142" height="142" src="docs/demo/demo-qr.png" alt="Scan to open the welcome screen"></a>

Scan the code or [start the demo](https://mall-at-newmarket-shopper.vercel.app/#/welcome). Shoppers can browse without an account.

1. Find **Woolworths** on the [store plan](https://mall-at-newmarket-shopper.vercel.app/#/site-plan/stores/woolworths) and pin Shop 63.
2. Build a [coffee and errands trip](https://mall-at-newmarket-shopper.vercel.app/#/plan-trip) and open **My Visit**.
3. Try the [360° entrance guide](https://mall-at-newmarket-shopper.vercel.app/#/navigate/arrival) and [browse offers](https://mall-at-newmarket-shopper.vercel.app/#/promotions).

<br clear="right">

| [Home](https://mall-at-newmarket-shopper.vercel.app/#/home) | [Plan a visit](https://mall-at-newmarket-shopper.vercel.app/#/plan-trip) | [Find a store](https://mall-at-newmarket-shopper.vercel.app/#/site-plan/stores/woolworths) |
| :---: | :---: | :---: |
| ![Home with store search and shortcuts](docs/demo/home.jpg) | ![Planner with coffee and errands](docs/demo/plan.jpg) | ![Woolworths at Shop 63](docs/demo/map.jpg) |

[Browse the photo gallery](https://mall-at-newmarket-shopper.vercel.app/#/home/gallery) or [preview the walk from Gate C to Woolworths](https://mall-at-newmarket-shopper.vercel.app/#/navigate/from/c/woolworths). Routes are illustrative. Follow signs at the centre.

## Promotion Hub

Retailers submit an offer for their branch. Centre marketing reviews it, chooses when it appears and monitors shopper activity. Staff can check a pass at the till and confirm redemption once.

Use the [protected demonstration](docs/HUB-DEMO.md) to rehearse with sample records. The [production Hub](https://mall-at-newmarket-shopper.vercel.app/#/studio) requires a named account. For app questions, [contact Carter Digitals](https://carterdigitals.co.za/contact). For visitor assistance, [contact the centre](https://mall-at-newmarket-shopper.vercel.app/#/support).

## For the Newmarket team

**Receiving the project?** Start with the [Newmarket handover checklist](docs/HANDOVER.md). It identifies the production baseline, release changes, owners to confirm and the acceptance tests.

## Run the shopper app

Use Node.js 24 and npm. Start in the repository root. No API keys, hosting account or database are needed for the packaged directory.

```sh
npm ci --ignore-scripts
npm run dev
```

Open [the local guide](http://127.0.0.1:3000/#/home). Search for a store, add it to **My Visit** and open **Map**. Stop the server with Ctrl+C. For optional local settings, copy [.env.example](.env.example) to `.env.local`. The development server reads this file on startup.

| I need to… | Start here |
| --- | --- |
| Run the full test suite and change code | [Development guide](CONTRIBUTING.md) |
| Find components, endpoints and storage boundaries | [Architecture and API guide](docs/ARCHITECTURE.md) |
| Configure Vercel, provision staff or roll back | [Operations runbook](docs/OPERATIONS.md) |
| Report a security issue or rotate access | [Security and data handling](SECURITY.md) |
| Review the changes and remaining checks | [Engineering review](docs/REVIEW.md) |
| Run a protected retailer and marketing demo | [Promotion Hub walkthrough](docs/HUB-DEMO.md) |
| Maintain hours, map references and visitor information | [Shopper reference](docs/SHOPPER.md) and [3D Navigate](docs/NAVIGATE.md) |
| Understand design decisions | [Newmarket research](docs/NEWMARKET-RESEARCH.md) |

## Repository map

| Path | Responsibility |
| --- | --- |
| [src](src) | Browser application, styles, shared domain rules and dated centre records |
| [public](public) | Public assets, fonts, licences, map scene and court walkthrough |
| [api](api) | Eight HTTP handlers shared by Vercel and Express |
| [lib](lib) | Server-only storage, permissions, campaign and voucher logic |
| [server.js](server.js) | Local Express adapter and development routes |
| [build.mjs](build.mjs), [build-pwa.mjs](build-pwa.mjs), [sw.js](sw.js) | Bundles, offline cache and update policy |
| [vercel.json](vercel.json) | Install, build, browser policies and public URL rewrites |
| [test](test), [tools](tools) | Node tests, disposable Redis runner, browser checks and release checks |
| [docs](docs), [evidence](evidence), [reel](reel) | Handover material and historical design references. These stay outside the published build. |

## Release checks

```sh
npm test
npm run check
npm audit --audit-level=high
npx --no-install playwright install chromium webkit
npm run test:browser
```

The first command skips storage tests. The full checks need local Redis and OpenSSL on Linux, macOS or WSL. [Development setup](CONTRIBUTING.md) covers system dependencies and browser installation. Each browser suite rebuilds `dist/`. Never publish a test build.

Production uses named accounts. The presenter login and sample campaigns belong to a protected preview. Keep staff codes, deployment links with access tokens, real enquiries and credentials outside the repository.
