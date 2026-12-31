# Release checks

Use the Node version in .nvmrc and the npm version pinned in package.json.
Run in a clean worktree without production credentials.

```sh
npm ci
npm run check
npm test
npm run db:check
npm run build
npx playwright install --with-deps --only-shell chromium firefox webkit
npm run test:e2e
```

Playwright starts its own loopback server on 3419. The suite checks public routes at desktop and touch widths in three engines. Axe runs at both Chromium widths. Failed traces are available in test-results for local inspection with npx playwright show-trace. Only use synthetic data. Login failure, pending duplicate clicks, 429 and 503 use intercepted responses. The local server has no database, so the enquiry route must return 503 when its rate limit store is unavailable. Vitest runs the same route with a stubbed store to check origin rejection, invalid submissions and rate limiting before persistence. Never load-test production.

Before merging, merge current origin/main into the feature branch, rerun checks and review CI. Check keyboard focus, zoom, reduced motion, screen reader announcements and any new dialogs or coding challenges manually. Use NEXT_PUBLIC_SITE_URL for a custom canonical origin. Confirm the Vercel production alias serves the merged title, sitemap, robots, course schema and contact links. Revert the squash commit through a PR if smoke checks regress.

Run Lighthouse on the production URL with a clean browser and save HTML and JSON under lighthouse-reports. Compare mobile runs under similar conditions. Target performance 90, accessibility, best practices and SEO 95, LCP 2.5 s and CLS 0.1. Check field INP separately in CrUX or consented RUM against 200 ms at p75. Lighthouse navigation does not measure field INP.
