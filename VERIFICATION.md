# Soundora verification

## Local results

- Strict TypeScript check, ESLint and the optimized Next.js 16.5.3 webpack build passed.
- Eight Vitest and React Testing Library tests passed. Coverage includes product filters and typo matching, paise calculations and coupon caps, OTP send limits, expiry, attempt cap and replay, session revocation, staff authorization, guest merge idempotency, conflicting admin stock edits, racing stock reservations, order retries, ownership, cancellation, invoice bytes, signature checks, duplicate capture, refund reconciliation, reservation expiry, cart and wishlist interactions.
- Three Playwright flows passed on the production server. Chrome opened a product, persisted a cart across a reload, enforced checkout login, moved the hero carousel, loaded a deferred product slider, opened quick view, searched and applied a price filter on mobile, and required login for /admin.
- Chrome viewport checks at 390, 820 and 1440 CSS pixels found no horizontal overflow on the home page. The tablet image uses a contained landscape crop.
- An isolated MongoDB 7.0.24 replica set exercised real indexes and transactions. Running scripts/seed.ts twice on a new sample database yielded 48 products, 12 categories, three banners and one coupon. The OTP tests intercepted mail transport and used an in-memory cookie jar. Payment tests used constructed signed messages and database events. No provider sent messages or moved funds.

## Mobile Lighthouse

Local production homepage in Chrome, Lighthouse 12.8.2, mobile defaults. The page used the sample catalog. Scores vary with CPU and network load.

| Run | Performance | Accessibility | Best practices | SEO |
| --- | ---: | ---: | ---: | ---: |
| Before changes | 64 | 96 | 96 | 100 |
| Deferred sliders, improved contrast and CSP-compatible validation | 76 | 100 | 100 | 100 |
| Same build with development server closed | 92 | 100 | 100 | 100 |

The isolated run recorded 1.2 s first contentful paint, 3.2 s largest contentful paint, 130 ms total blocking time and zero layout shift. The first post-change run had 950 ms total blocking time. The performance target was reached in isolation and remains variable. Repeat measurements with real inventory, public hosting, representative network conditions and payment scripts. The machine-readable isolated result is in [lighthouse-mobile.json](lighthouse-mobile.json). A score is not a manual accessibility audit.

## Remaining launch work

The project has not been deployed. No production credentials were supplied. No live Atlas, Redis, Google, Resend, Twilio, Cloudinary, Razorpay, Shiprocket, GitHub or Vercel connection was proven. Configure and test each enabled service on staging. Test the full privileged sign-in and recovery process, the provider-specific success and failure paths, checkout retries, contact linking, refunds, and real notification delivery before accepting orders. Confirm authorized provider methods and callback URLs. Run a dependency and application security review, rate-limit and load tests, keyboard and screen-reader review, and disaster recovery drill.

The session and OTP layer is application code backed by MongoDB with openid-client for Google and OTPAuth for TOTP. It does not use Auth.js. Some admin forms use structured JSON for nested data and CSV uses one JSON column. Reports export by page. Color is the stock-bearing variant dimension. Price filters and technical facets use a defined set of options. Recommendations use category and merchandising rules. Banners use products, and the promotional category grid uses category order. Staff manage shipment milestones manually. No carrier labels or automatic COD reimbursements are generated. The sample invoice and tax calculation need merchant-specific compliance work. The customer order view is bounded to the latest 100 orders and the fallback fuzzy search to 2,000 filtered candidates. Large deployments should paginate those views further, enforce a trusted edge, review CSP inline allowances, add monitoring, and verify per-environment backup and restore procedures.

The project uses an npm lockfile and legacy peer resolution with explicit peer installs. ESLint 9, TypeScript 5 and Lighthouse 12 are pinned major lines for compatibility with the local runtime. Audit version support and dependency alerts before release. See [README](README.md) for setup steps and operational assumptions.
