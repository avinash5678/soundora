# Soundora

A configurable, India-focused audio storefront and operations console built with Next.js App Router, strict TypeScript, React, Tailwind 4, Geist, Radix/shadcn-style controls, Zustand, TanStack Query, React Hook Form, Zod, Sonner, Swiper, Motion and Recharts. MongoDB transactions coordinate stock, orders, redemptions and payment records. See [implementation plan](PLAN.md), [art sources](ART.md) and [verification notes](VERIFICATION.md).

## Local catalog

Use Node 22 LTS with npm. The tested machine used Node 22.16 and Chrome. From the project directory run the following commands.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. With no MongoDB URI the catalog uses 48 sample records and 24 original product packshots plus the hero image. Cart quotes and browser state work locally. The preview never simulates OTP delivery, payment success, or a staff session. Sign-in, newsletter writes and real checkout require services. Do not publish a preview as a functioning shop.

## Connect data

1. Copy `.env.example` to `.env.local` and keep it out of version control. Use the exact same origin for AUTH_URL and NEXT_PUBLIC_APP_URL, including scheme and port, without a trailing slash. Visit that exact hostname. Use HTTPS outside local development. Set NEXT_PUBLIC_BRAND before building and seeding.
2. Create separate development, staging and production Atlas databases on replica sets with transactions. Create a dedicated database user with read/write permissions restricted to the deployment database. Restrict network access to the application and operations hosts. Put a connection string including the database name into MONGODB_URI. URL encode credentials. Build the unique, TTL and lookup indexes declared in src/models before taking traffic. Allow index creation during initial provisioning.
3. Generate three independent random values with a secure password manager or `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"` run three times. Set AUTH_SECRET, OTP_SECRET and CRON_SECRET separately. Protect AUTH_SECRET as a persistent identity key. Rotating it without migrating identity hashes will break account mapping.
4. For **sample data only**, use an empty database whose name ends with `_sample`, set ALLOW_SAMPLE_SEED=yes and run `npm run seed`. Clear that flag afterward. Existing keys are skipped. Sample reviews, prices, discounts, specs, names and stock are illustrative. The sample coupon is LISTEN10. Products share imagery across editions. Replace the sample catalog, offers and copy before launch.
5. For a new live database, bootstrap an admin after configuring email. Create real categories and products, then banners keyed by active product slugs. No sample records are inserted automatically. Replace all default policy language and the example support address under Settings. Check taxes, consumer disclosures, invoice fields, warranty, returns and accessibility with appropriate reviewers.
6. For Atlas Search create a search index on the products collection with [this definition](scripts/search-index.json) and set ATLAS_SEARCH_INDEX to its name. Without it, the fallback checks up to 2,000 filtered candidates. Use Atlas Search for large catalogs.
7. Configure Upstash Redis REST URL and token for the shared site cache and rate counters. Use a separate database per deployment. With Redis unset the app bypasses the site cache and uses MongoDB TTL counters. On Vercel the server uses the platform forwarded address. Outside Vercel set TRUST_PROXY=1 only if the edge strips and rewrites forwarded headers. Otherwise IP limits share a single bucket. Apply edge request size limits, bot protection and monitoring.
8. Run `npx tsx --env-file=.env.local scripts/check-env.ts`. This checks variable structure and integration groups. It does not contact providers.

## Authentication and staff

- Set RESEND_API_KEY and EMAIL_FROM for a verified Resend domain. Test sending to a real staging mailbox. Order notifications use a persistent delivery queue and Resend idempotency keys. The cron worker retries pending notifications. Mobile-only users need to link an email for email updates.
- For [Twilio Verify](https://www.twilio.com/docs/verify/api/verification), set the account SID, auth token and verification service SID. Enable SMS for your recipients and custom codes on the service. Use six digits. The app accepts Indian mobile numbers. It enforces five minutes, a 30-second resend interval and five attempts even if provider defaults differ. It uses one paste-friendly autofill field. Verify delivery and sender registration before rollout. Never put codes in application logs.
- Create a Google web OAuth client and register `<AUTH_URL>/api/google/callback`. Supply GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET. The openid-client flow uses PKCE, state and verified email. OTP and Google use the same database-backed opaque session system. Verified customers can add their other contact in Profile. Separate existing accounts cannot be automatically merged.
- Sign in once with the intended admin email. In a private interactive terminal connected to the correct environment run `npm run admin -- owner@your-domain.example` with the actual verified address. Scan by entering the private setup key manually into an authenticator, then enter its code at the prompt. Clear terminal history and scrollback. Do not capture the setup key in CI logs. This procedure refuses to run once a super admin exists. Sign back in with an email code and the current authenticator code under Staff sign-in.
- Additional staff first verify email and enroll under Account → Security. The super admin can then change their role under /admin → Customers. A role change revokes existing sessions. Staff must use email plus TOTP. Privileged sessions last one hour. Customer sessions last 14 days. Restrict database and backup access, including access to authenticator seeds. Plan recovery and key management before rollout.

## Payments and fulfillment

Use separate Razorpay test and live accounts or key sets. Keep RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET server-only. Set RAZORPAY_KEY_ID to the matching public ID. The checkout receives the ID with the backend-created order. NEXT_PUBLIC_RAZORPAY_KEY_ID is reserved for deployments that also need that ID at build time. Enable automatic capture and the payment methods available to the merchant. Configure the same HTTPS webhook path in the matching dashboard mode at `/api/webhook` with a distinct signing secret. Subscribe to payment.captured, refund.processed and refund.failed.

The server calculates integer paise, checks the expected total and reserves stock for 15 minutes. The shipping example charges ₹79 at or below ₹999 and displays an inclusive 18% tax estimate. Configure actual rates and a compliant tax invoice template before selling. The included simple PDF uses Latin text. The [checkout verification](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) uses the stored gateway order ID and requires a captured INR payment. [Webhooks](https://razorpay.com/docs/webhooks/validate-test/) use the raw body. Captures are deduplicated inside a transaction. Incomplete payments stay pending for retry. A capture after cancellation is flagged for refund. Open the cancelled order and process or refresh the refund as Super Admin. Reconcile provider records daily, including late captures, failed refunds, and unsigned or missing events.

Run a test order through successful, denied, abandoned and repeated checkout, duplicate events, cancellation and full refund before switching keys. The browser never handles raw card details directly. COD uses the same inventory transaction. Cash refunds require an offline repayment process. No real charges or refunds are required for unit tests.

For delivery either set SERVICEABLE_PINS to a comma-separated list of six-digit PIN codes or configure SHIPROCKET_EMAIL, SHIPROCKET_PASSWORD and SHIPROCKET_PICKUP_PIN. The Shiprocket adapter checks serviceability and estimates using a 1 kg COD parcel. Set real weights and courier rules before launch. Staff enter tracking numbers and update each shipping stage manually. The customer sees a timeline, estimated delivery date and tracking number. Automatic label purchasing and carrier event polling are outside this adapter.

## Catalog and content

Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET. Authenticated image uploads accept JPEG, WebP and PNG below 4 MB. Sharp decodes and re-encodes them before a signed upload. Only local audio paths or Cloudinary HTTPS URLs are accepted by the product schema. Add hosted video URLs to videos.

Use /admin for catalog, customers, coupons, orders, returns, moderation and site settings. Simple fields are editable directly. Nested variants, specs, features, image lists, policy content and targeting arrays use JSON fields. All prices, minimums, caps and fixed discounts are in paise. A percentage value of 10 means 10%. Use UTC ISO expiry timestamps. Use a unique stable product slug and SKU. Copy the image URL into the matching variant. Keep existing variants for products with orders. Set status to archived to withdraw a product. Tag collections with New Arrival or Limited Offer. Categories support a parent slug. Banner headline line breaks use a newline. Export a page of products for the import format. The CSV contains one quoted JSON column named product, at most 250 rows per import. Keep updatedAt intact for existing products. Conflicting stock edits require a fresh export.

## Verification and deployment

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run start
npm run e2e
```

Run browser checks in a second terminal. TEST_URL can point at a running local preview. The browser suite uses local Chrome or Playwright Chromium in CI. The MongoDB integration suite downloads a disposable local MongoDB binary on first run and uses a replica set. It never points at Atlas. The test mail transport is intercepted in Vitest only. Format source with `npm run format`.

Push the project directory as repository root with the lockfile and .npmrc. The GitHub workflow runs checks on pushes and pull requests. To automate gated deployment create a Vercel project with the Next.js preset, select Node 22, set credentials per environment and configure VERCEL_DEPLOY_HOOK as a GitHub Actions secret. Avoid duplicate automatic production deploys. Configure HTTPS, the public origin and provider callbacks for each environment. The minute schedule in vercel.json needs a plan supporting that cadence. Alternatively use a trusted scheduler calling GET /api/cron with an Authorization header of Bearer followed by CRON_SECRET. Alert on failed runs, stale reservations and notification backlog. Do not open checkout without this worker.

Enable Atlas continuous backup and point-in-time restore where available. Choose recovery targets, retain encrypted snapshots separately, and test restores into a new restricted cluster. In an incident pause writes at the edge, stop scheduled jobs, preserve event history, restore and verify indexes and stock. Reconcile post-snapshot payments, refunds, redemptions and shipments with each provider before redirecting traffic. Revoke stale sessions and rotate affected secrets with a migration plan. Repeat a staged order and cancellation before reopening.

Review [verification notes](VERIFICATION.md) before using this project with real customers.
