import { createHmac, timingSafeEqual } from "node:crypto";
import { Redis } from "@upstash/redis";
import { z } from "zod";
import { Limits, db } from "../models";
export class Failure extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function check(
  test: unknown,
  message: string,
  status = 400,
): asserts test {
  if (!test) throw new Failure(message, status);
}
export function env(key: string) {
  const v = process.env[key];
  check(
    v &&
      v.length >=
        (["AUTH_SECRET", "OTP_SECRET", "CRON_SECRET"].includes(key) ? 32 : 1),
    "Service configuration required",
    503,
  );
  return v;
}
export const sign = (s: string, key: string) =>
  createHmac("sha256", key).update(s).digest("hex");
export const equal = (a: string, b: string) =>
  Buffer.byteLength(a) === Buffer.byteLength(b) &&
  timingSafeEqual(Buffer.from(a), Buffer.from(b));
export const redis = () =>
  process.env.UPSTASH_REDIS_REST_URL ? Redis.fromEnv() : null;
export function origin(req: Request) {
  check(
    req.headers.get("origin") === new URL(env("AUTH_URL")).origin,
    "Invalid origin",
    403,
  );
}
export function ip(req: Request) {
  return process.env.VERCEL
    ? req.headers.get("x-vercel-forwarded-for") || "shared"
    : process.env.TRUST_PROXY === "1"
      ? req.headers.get("x-forwarded-for")?.split(",")[0] || "shared"
      : "shared";
}
export async function limit(key: string, max: number, seconds = 600) {
  const id =
    "limit:" +
    sign(key, env("AUTH_SECRET")) +
    ":" +
    Math.floor(Date.now() / 1000 / seconds);
  const r = redis();
  if (r) {
    const [n] = await r
      .multi()
      .incr(id)
      .expire(id, seconds * 2)
      .exec<[number, number]>();
    check(n <= max, "Please try again later", 429);
  } else {
    await db();
    const l = await Limits.findOneAndUpdate(
      { key: id },
      {
        $inc: { n: 1 },
        $setOnInsert: { expires: new Date(Date.now() + seconds * 2000) },
      },
      { upsert: true, returnDocument: "after" },
    );
    check(l && l.n <= max, "Please try again later", 429);
  }
}
export async function remote<T>(url: string, init: RequestInit) {
  const response = await fetch(url, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  check(response.ok, "Provider unavailable. Please try again later.", 502);
  return (await response.json()) as T;
}
export const basic = (id: string, secret: string) =>
  "Basic " + Buffer.from(env(id) + ":" + env(secret)).toString("base64");
export async function email(
  to: string,
  subject: string,
  text: string,
  key?: string,
) {
  return remote("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + env("RESEND_API_KEY"),
      "Content-Type": "application/json",
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    body: JSON.stringify({ from: env("EMAIL_FROM"), to, subject, text }),
  });
}
export function fail(e: unknown) {
  const status =
    e instanceof Failure
      ? e.status
      : e instanceof z.ZodError
        ? 400
        : typeof e === "object" && e && "code" in e && e.code === 11000
          ? 409
          : 500;
  return Response.json(
    {
      error:
        e instanceof Failure
          ? e.message
          : status === 400
            ? "Check the submitted fields"
            : status === 409
              ? "Already used or submitted"
              : "Request failed. Please retry.",
    },
    { status },
  );
}
