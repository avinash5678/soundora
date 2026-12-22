import { z } from "zod";
import { after } from "next/server";
import { check, fail, ip, limit, origin } from "@/lib/server";
import { pin, statuses } from "@/lib/contracts";
import { db, Subscribers, Carts, Users } from "@/models";
import {
  contact,
  consume,
  issue,
  login,
  logout,
  requireUser,
} from "@/features/auth";
import { delivery } from "@/services/shipping";
import { customer } from "@/features/customer";
import {
  cartInput,
  checkout,
  createOrder,
  flush,
  paymentOrder,
  quote,
  transition,
  verify,
} from "@/features/orders";
async function run(action: string, req: Request) {
  check(
    Number(req.headers.get("content-length") || 0) < 1500000,
    "Request too large",
  );
  const data: unknown = await req.json(),
    addr = ip(req);
  if (process.env.MONGODB_URI) {
    origin(req);
    await db();
    await limit("api" + addr, 180, 60);
  }
  if (action === "quote") {
    const { cart, code } = cartInput.parse(data);
    return quote(cart, code);
  }
  if (action === "delivery") return delivery(z.object({ pin }).parse(data).pin);
  check(
    process.env.MONGODB_URI,
    "Connect MongoDB and configure providers to use this feature.",
    503,
  );
  if (action === "send" || action === "verify") {
    const { to, code, factor } = z
      .object({
        to: contact,
        code: z.string().optional(),
        factor: z.string().max(6).optional(),
      })
      .parse(data);
    if (action === "send") await issue(to, addr);
    else {
      await consume(
        to,
        z
          .string()
          .regex(/^\d{6}$/)
          .parse(code),
        addr,
      );
      await login(to, factor);
    }
    return { ok: true };
  }
  if (action === "newsletter") {
    const { email } = z.object({ email: z.email().toLowerCase() }).parse(data);
    await Subscribers.updateOne(
      { email },
      { $setOnInsert: { email } },
      { upsert: true },
    );
    return { ok: true };
  }
  const u = await requireUser(),
    user = u.key;
  if (action === "link") {
    const { to, code } = z
      .object({ to: contact, code: z.string().regex(/^\d{6}$/) })
      .parse(data);
    check(u.role === "Customer", "Staff accounts cannot link contacts");
    await consume(to, code, addr);
    const field = to.startsWith("+") ? "mobile" : "email";
    check(
      !u[field] &&
        (await Users.findOneAndUpdate(
          { key: user, [field]: { $exists: false } },
          { $set: { [field]: to } },
        )),
      "Contact already verified",
    );
    return { ok: true };
  }
  if (action === "logout" || action === "logout-all") {
    await logout(action === "logout-all");
    return { ok: true };
  }
  if (["order", "payment", "confirm", "status"].includes(action)) {
    after(async () => {
      await flush().catch(() => undefined);
    });
    if (action === "order") {
      const o = await createOrder(user, checkout.parse(data));
      if (o.status === "Confirmed")
        await Carts.updateOne({ user }, { $set: { items: [] } });
      return { id: o.id, status: o.status, method: o.method };
    }
    const { id } = z.object({ id: z.uuid() }).parse(data);
    if (action === "payment") return paymentOrder(id, user);
    if (action === "confirm") {
      const p = z
        .object({
          razorpay_payment_id: z.string().regex(/^pay_\w+$/),
          razorpay_signature: z.string(),
        })
        .parse(data);
      await verify(id, user, p.razorpay_payment_id, p.razorpay_signature);
      await Carts.updateOne({ user }, { $set: { items: [] } });
      return { ok: true };
    }
    const { status, info } = z
      .object({
        status: z.enum(statuses),
        info: z.string().max(300).optional(),
      })
      .parse(data);
    await transition(id, status, { user, admin: u.role !== "Customer" }, info);
    return { ok: true };
  }
  return customer(action, data, u);
}
export async function POST(
  req: Request,
  { params }: { params: Promise<{ action: string }> },
) {
  try {
    return Response.json(await run((await params).action, req));
  } catch (e) {
    return fail(e);
  }
}
