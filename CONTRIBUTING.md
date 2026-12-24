# Development guide

## Reproduce the build

Use a checkout of the agreed release commit. Run commands from the repository root on Node.js 24. [The version file](.nvmrc) selects the same major as CI. Use the checked-in npm lockfile and keep platform-specific optional packages enabled for esbuild.

On Ubuntu or WSL, install the system tools and browsers once. The Playwright command with `--with-deps` can require administrator access.

```sh
sudo apt-get update
sudo apt-get install -y redis-server openssl
npm ci --ignore-scripts
npx --no-install playwright install --with-deps chromium webkit
```

On macOS use a local Redis installation and an OpenSSL binary supporting `req -addext`. Run `npx --no-install playwright install chromium webkit`. You do not need a running Redis service. The test runner starts its own process. Use WSL on Windows for the Unix socket tests.

## Choose a local mode

| Goal | Command | Behaviour |
| --- | --- | --- |
| Edit source | `npm run dev` | Serves unbundled modules on `127.0.0.1:3000`. Reload after edits. No service worker installation. |
| Try local examples | Set `PROMOTIONS_PREVIEW_FIXTURES=1` in `.env.local` and restart development | Example campaigns stay on the device. Use fictional input. |
| Test the offline guide | Use the commands below | Serves a bundled preview without storage. Allow installation, reload online once, then disconnect. |
| Exercise staff and retail operations | `npm run test:hub` | Launches temporary HTTPS, two presenter roles and an isolated Redis database. No hosted secrets. |

```sh
VERCEL_ENV=preview npm run build
NODE_ENV=production VERCEL_ENV=preview PORT=3100 npm start
```

Visit [the bundled preview](http://127.0.0.1:3100/#/home). Keep development and the installed PWA on different origins so an old worker cannot control the source server. `NODE_ENV` selects the static root. `VERCEL_ENV` selects the hosting mode. `npm start` does not read `.env.local`.

## Test matrix

| Command | Coverage |
| --- | --- |
| `npm test` | Fast Node checks. Redis-dependent cases explicitly skip. |
| `npm run test:integration` | All Node tests, including real Redis transactions and account revocation. Expect zero skips. |
| `npm run build` | Replaces `dist/`, builds the client and generates the worker manifest. Does not create staff accounts. |
| `npm run check` | Full integration suite, build, output inventory and local documentation links. |
| `npm run test:hub` | Staff sessions, roles, corrections, campaign approval, public share link, claim and redemption, reports, exhibitions |
| `npm run test:shopper` | Published directory, planning, parking, maps, motion and offline recovery |
| `npm run test:e2e` | History, navigation, gallery and offline fallback with device fixtures |
| `npm run test:map` | Chromium software WebGL, 3D handshake, visit pins, 2D route and court walkthrough |
| `npm run test:browser` | The four browser suites in order. Run serially because they share `dist/`. |

[The runner](tools/integration-runner.mjs) passes a limited environment to child processes. It creates a temporary directory, a private Redis Unix socket with persistence disabled and an HTTP adapter bound to loopback. It stops Redis and removes the directory on normal completion or test failure. Never supply hosted Redis credentials to any test. Run the npm entry points so a developer's existing environment cannot point tests at shared data.

Set `CHROMIUM_PATH` to an installed Chromium executable when necessary. Set `BROWSER_ENGINE=webkit` or `chromium` for a targeted Hub, shopper or end-to-end run. Unset it before release checks. The separate map check always uses Chromium. The shopper and end-to-end checks use local ports 31786–31788. Close other test runs before retrying a port conflict.

## Making a change

1. Confirm the release branch with the maintainer. Start a short-lived branch from the agreed SHA. Keep unrelated formatting and dependency upgrades separate.
2. For a store edit, retain its stable ID. Check [the directory rules](src/directory-content.js), pins, public holidays and exceptions. For access changes, add both role and unauthorised cases in [test](test). Keep account checks on the server.
3. Add tests for the expected result and failure path. Run `npm run check` and `npm run test:browser`. Review `npm audit --audit-level=high`, lockfile changes and third-party licences. Do not force dependency upgrades without compatibility checks.
4. Open a pull request with the before and after behaviour, test results, rollout effects and rollback notes. Use fictional, redacted data in screenshots. Include phone widths, dark mode and reduced motion when the interface changes.
5. Have the relevant owner verify the protected preview. Production deployment is a separate decision under the [operations runbook](docs/OPERATIONS.md).

[CI](.github/workflows/checks.yml) runs with read-only repository permissions and no application secrets. It does not deploy. A connected Vercel Git integration can still create previews or publish changes to its configured production branch independently.

## Maintenance notes

Check the lockfile in the same change as a dependency update. Review both the npm version of Three.js and the separate versioned assets under [public/vendor](public/vendor). The viewer's OrbitControls import points to the adjacent local module. Preserve that import and the licence when replacing the viewer. The historical `r1-` and `r2-` scripts under `tools/` are reference checks for prior designs, outside the release suite.
