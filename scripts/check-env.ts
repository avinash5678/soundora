import { z } from "zod";
const required = [
  "MONGODB_URI",
  "AUTH_SECRET",
  "AUTH_URL",
  "OTP_SECRET",
  "CRON_SECRET",
  "NEXT_PUBLIC_APP_URL",
  "EMAIL_FROM",
  "RESEND_API_KEY",
];
const groups = [
  ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_VERIFY_SERVICE_SID"],
  ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
  ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"],
  ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"],
  ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"],
  ["SHIPROCKET_EMAIL", "SHIPROCKET_PASSWORD", "SHIPROCKET_PICKUP_PIN"],
];
const vars = process.env;
const problems = required.filter((k) => !vars[k]);
for (const g of groups) {
  if (g.some((k) => vars[k])) problems.push(...g.filter((k) => !vars[k]));
  else console.info("Disabled integration", g[0]);
}
if (!vars.SERVICEABLE_PINS && !vars.SHIPROCKET_EMAIL)
  problems.push("delivery coverage");
for (const k of ["AUTH_SECRET", "OTP_SECRET", "CRON_SECRET"])
  if (!z.string().min(32).safeParse(vars[k]).success) problems.push(k);
if (new Set([vars.AUTH_SECRET, vars.OTP_SECRET, vars.CRON_SECRET]).size !== 3)
  problems.push("secret separation");
if (
  !z.url().safeParse(vars.AUTH_URL).success ||
  vars.AUTH_URL !== vars.NEXT_PUBLIC_APP_URL
)
  problems.push("matching origins");
if (!vars.MONGODB_URI?.startsWith("mongodb")) problems.push("MongoDB URI");
if (problems.length) {
  console.error("Check configuration", Array.from(new Set(problems)));
  process.exitCode = 1;
} else
  console.log(
    "Configuration structure validated. Verify external connections separately.",
  );
