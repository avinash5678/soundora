import { cookies } from "next/headers";
import { randomBytes, randomInt } from "node:crypto";
import * as oidc from "openid-client";
import { TOTP } from "otpauth";
import { z } from "zod";
import { db, Users, Accounts, Sessions, OTP, type User } from "../models";
import {
  env,
  equal,
  check,
  sign,
  remote,
  basic,
  email,
  limit,
} from "../lib/server";
import { brand } from "../lib/contracts";
export const contact = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.union([z.email().max(200), z.string().regex(/^\+91[6-9]\d{9}$/)]));
export const generate = () => String(randomInt(100000, 1000000));
const hash = (s: string) => sign(s, env("AUTH_SECRET"));
const digest = (key: string, code: string) =>
  sign(key + "|" + code, env("OTP_SECRET"));
const options = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};
const twilio = (path: string, body: Record<string, string>) =>
  remote<{ sid: string; status: string }>(
    "https://verify.twilio.com/v2/Services/" +
      env("TWILIO_VERIFY_SERVICE_SID") +
      "/" +
      path,
    {
      method: "POST",
      headers: {
        Authorization: basic("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN"),
      },
      body: new URLSearchParams(body),
    },
  );
export async function issue(to: string, ip: string) {
  await db();
  const key = hash(to);
  await Promise.all([limit("send" + ip, 20), limit(key, 5)]);
  const old = await OTP.findOne({ key });
  check(
    !old || +old.sent <= Date.now() - 30000,
    "Wait 30 seconds before resending",
    429,
  );
  const code = generate(),
    h = digest(key, code);
  const record = await OTP.findOneAndUpdate(
    {
      key,
      $or: [
        { sent: { $lte: new Date(Date.now() - 30000) } },
        { sent: { $exists: false } },
      ],
    },
    {
      $set: {
        digest: h,
        tries: 0,
        sent: new Date(),
        expires: new Date(Date.now() + 300000),
      },
      $unset: { sid: 1 },
    },
    { upsert: true, returnDocument: "after" },
  );
  check(record, "Please retry");
  if (to.startsWith("+")) {
    if (old?.sid)
      await twilio("Verifications/" + old.sid, { Status: "canceled" }).catch(
        () => null,
      );
    const v = await twilio("Verifications", {
      To: to,
      Channel: "sms",
      CustomCode: code,
    });
    await OTP.updateOne({ key, digest: h }, { $set: { sid: v.sid } });
  } else
    await email(
      to,
      brand + " sign-in",
      "Your code is " +
        code +
        ". It expires in five minutes. Never share this code.",
    );
}
export async function consume(to: string, code: string, ip: string) {
  await db();
  const key = hash(to),
    msg = "Invalid or expired code";
  await Promise.all([limit("verify" + ip, 60), limit("verify" + key, 25)]);
  const row = await OTP.findOneAndUpdate(
    { key, expires: { $gt: new Date() }, tries: { $lt: 5 } },
    { $inc: { tries: 1 } },
  );
  check(row && equal(row.digest, digest(key, code)), msg);
  if (to.startsWith("+")) {
    check(row.sid, msg);
    const v = await twilio("VerificationCheck", {
      VerificationSid: row.sid,
      Code: code,
    });
    check(v.status === "approved", msg);
  }
  check(
    await OTP.findOneAndDelete({
      _id: row._id,
      digest: row.digest,
      expires: { $gt: new Date() },
    }),
    msg,
  );
}
export function privileged(u: User, strong: boolean) {
  return !u.suspended && u.role !== "Customer" && strong;
}
export async function login(to: string, factor = "", subject?: string) {
  const mobile = to.startsWith("+"),
    linked = await Users.findOne(
      mobile ? { mobile: to } : { email: to },
      "key",
    );
  const key = linked?.key || hash(to);
  const u = await Users.findOneAndUpdate(
    { key },
    {
      $setOnInsert: { name: "", ...(mobile ? { mobile: to } : { email: to }) },
    },
    { upsert: true, returnDocument: "after" },
  );
  check(u && !u.suspended, "Cannot sign in", 403);
  if (subject)
    await Accounts.updateOne(
      { user: key, provider: "google", subject },
      { $setOnInsert: { user: key } },
      { upsert: true },
    );
  let strong = false;
  if (u.role !== "Customer") {
    check(!mobile, "Staff sign-in requires email", 403);
    check(
      u.totp && factor,
      "Use email and your authenticator code for staff access",
      403,
    );
    const step = Math.floor(Date.now() / 30000);
    check(
      new TOTP({ secret: u.totp }).validate({ token: factor, window: 0 }) ===
        0 &&
        (await Users.findOneAndUpdate(
          {
            key,
            $or: [
              { lastStep: { $lt: step } },
              { lastStep: { $exists: false } },
            ],
          },
          { $set: { lastStep: step } },
        )),
      "Invalid authenticator code",
      403,
    );
    strong = true;
  }
  const token = randomBytes(32).toString("hex"),
    maxAge = strong ? 3600 : 86400 * 14;
  await Sessions.create({
    token: hash(token),
    user: key,
    strong,
    expires: new Date(Date.now() + maxAge * 1000),
  });
  (await cookies()).set("sid", token, { ...options, maxAge });
}
export async function current() {
  const token = (await cookies()).get("sid")?.value;
  if (!token || !process.env.MONGODB_URI) return null;
  await db();
  const session = await Sessions.findOne({
    token: hash(token),
    expires: { $gt: new Date() },
  });
  if (!session) return null;
  const u = await Users.findOne(
    { key: session.user, suspended: false },
    "-totp -lastStep",
  ).lean();
  if (!u || (u.role !== "Customer" && !privileged(u, session.strong)))
    return null;
  return u;
}
export async function requireUser(admin = false) {
  const u = await current();
  check(u, "Sign in to continue", 401);
  check(!admin || u.role !== "Customer", "Access denied", 403);
  return u;
}
export async function logout(all = false) {
  const c = await cookies(),
    s = c.get("sid")?.value;
  if (s) {
    await db();
    await Sessions.deleteMany(
      all ? { user: (await requireUser()).key } : { token: hash(s) },
    );
    c.delete("sid");
  }
}
async function google() {
  return oidc.discovery(
    new URL("https://accounts.google.com"),
    env("GOOGLE_CLIENT_ID"),
    env("GOOGLE_CLIENT_SECRET"),
  );
}
export function safePath(p: string) {
  return /^\/(?!\/)[^\\\r\n\t]*$/.test(p) &&
    new URL(p, "https://local.invalid").origin === "https://local.invalid"
    ? p
    : "/";
}
export async function googleFlow(req: Request, start: boolean) {
  await db();
  const c = await cookies(),
    config = await google(),
    url = new URL(req.url),
    callback = new URL("/api/google/callback", env("AUTH_URL"));
  if (start) {
    const state = oidc.randomState(),
      verifier = oidc.randomPKCECodeVerifier(),
      back = safePath(url.searchParams.get("back") || "/");
    c.set("oauth", JSON.stringify({ state, verifier, back }), {
      ...options,
      maxAge: 300,
    });
    return Response.redirect(
      oidc.buildAuthorizationUrl(config, {
        redirect_uri: callback.href,
        scope: "openid email",
        state,
        code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
        code_challenge_method: "S256",
        response_type: "code",
      }),
    );
  }
  const raw = c.get("oauth")?.value;
  check(raw, "Restart sign-in");
  c.delete("oauth");
  const { state, verifier, back } = JSON.parse(raw);
  callback.search = url.search;
  const tokens = await oidc.authorizationCodeGrant(config, callback, {
    pkceCodeVerifier: verifier,
    expectedState: state,
    idTokenExpected: true,
  });
  const claims = tokens.claims();
  check(claims?.email_verified === true, "Verified email required");
  await login(contact.parse(claims.email), "", claims.sub);
  return Response.redirect(new URL(safePath(back), env("AUTH_URL")));
}
