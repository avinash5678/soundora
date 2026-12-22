import { z } from "zod";
import type { ClientSession } from "mongoose";
import {
  Orders,
  Products,
  Stock,
  Redemptions,
  Coupons,
  Returns,
  Notifications,
  Users,
  Events,
  Refunds,
  Payments,
  transaction,
  db,
  Logs,
} from "../models";
import {
  address,
  basket,
  brand,
  merge,
  money,
  type Order,
  type Status,
  type Item,
} from "../lib/contracts";
import {
  basic,
  check,
  email,
  env,
  equal,
  Failure,
  remote,
  sign,
} from "../lib/server";
import { priceCart } from "./pricing";
import { samples } from "./samples";
import { delivery } from "../services/shipping";
export const cartInput = z.object({
  cart: basket.min(1),
  code: z.string().max(24).default(""),
});
export const checkout = cartInput.extend({
  id: z.uuid(),
  address,
  method: z.enum(["COD", "Razorpay"]),
  expected: z.int().positive(),
});
export async function quote(
  cart: Item[],
  code: string,
  session?: ClientSession,
) {
  const live = !!process.env.MONGODB_URI;
  if (live) await db();
  const products = live
    ? await Products.find({ slug: { $in: cart.map((x) => x.slug) } })
        .session(session || null)
        .lean()
    : samples;
  const coupon =
    code && live
      ? await Coupons.findOne({ code })
          .session(session || null)
          .lean()
      : null;
  check(
    !code || (coupon && coupon.used < coupon.limit),
    "Invalid or exhausted coupon",
  );
  try {
    return priceCart(cart, products, coupon || undefined);
  } catch (e) {
    throw new Failure((e as Error).message);
  }
}
async function inventory(
  id: string,
  items: Item[],
  direction: 1 | -1,
  session: ClientSession,
) {
  for (const x of merge(
    [],
    items.map(({ slug, color, qty }) => ({ slug, color, qty })),
  )) {
    const delta = direction * x.qty;
    const res = await Products.updateOne(
      {
        slug: x.slug,
        variants: {
          $elemMatch: {
            color: x.color,
            stock: { $gte: direction < 0 ? x.qty : 0 },
          },
        },
      },
      { $inc: { "variants.$.stock": delta, sold: -delta } },
      { session },
    );
    check(res.modifiedCount, "Stock changed. Review your cart.", 409);
    await Stock.create([{ order: id, slug: x.slug, color: x.color, delta }], {
      session,
    });
  }
}
async function notify(o: Order, session: ClientSession) {
  await Notifications.create(
    [{ user: o.user, order: o.id, message: o.status, sent: false }],
    { session },
  );
}
export async function flush() {
  const list = await Notifications.find({ sent: false }).limit(30);
  for (const n of list) {
    const u = await Users.findOne({ key: n.user });
    if (u?.email)
      await email(
        u.email,
        brand + " order " + n.order,
        n.message + " · Order " + n.order,
        String(n._id),
      );
    n.sent = true;
    await n.save();
  }
}
export async function createOrder(
  user: string,
  input: z.infer<typeof checkout>,
) {
  await db();
  const { id, cart, code, method, address } = input;
  const prev = await Orders.findOne({ id, user });
  if (prev) return prev;
  if (method === "Razorpay") {
    env("RAZORPAY_KEY_ID");
    env("RAZORPAY_KEY_SECRET");
  }
  check(
    process.env.SERVICEABLE_PINS || process.env.SHIPROCKET_EMAIL,
    "Shipping unavailable",
    503,
  );
  const { eta } = await delivery(address.pin);
  return transaction(async (session) => {
    const existing = await Orders.findOne({ id, user }).session(session);
    if (existing) return existing;
    const q = await quote(cart, code, session);
    check(q.total === input.expected, "Total changed. Review your cart.", 409);
    if (code) {
      check(
        await Coupons.findOneAndUpdate(
          { code, $expr: { $lt: ["$used", "$limit"] } },
          { $inc: { used: 1 } },
          { session },
        ),
        "Coupon exhausted",
      );
      await Redemptions.create([{ order: id, user, code }], { session });
    }
    await inventory(id, cart, -1, session);
    const status = method === "COD" ? "Confirmed" : "Pending Payment";
    const [o] = await Orders.create(
      [
        {
          ...q,
          id,
          user,
          method,
          address,
          status,
          history: [{ status, at: new Date() }],
          eta,
          expires: new Date(Date.now() + 900000),
        },
      ],
      { session },
    );
    if (method === "COD") await notify(o, session);
    return o;
  });
}
export const nextStatus: Partial<Record<Status, Status[]>> = {
  "Pending Payment": ["Confirmed", "Cancelled"],
  Confirmed: ["Processing", "Cancelled"],
  Processing: ["Packed", "Cancelled"],
  Packed: ["Shipped"],
  Shipped: ["Out for Delivery"],
  "Out for Delivery": ["Delivered"],
  Delivered: ["Return Requested"],
  "Return Requested": ["Returned", "Delivered"],
  Returned: ["Refunded"],
  Cancelled: ["Refunded"],
};
type Actor = { user: string; admin?: boolean; internal?: boolean };
export async function transition(
  id: string,
  status: Status,
  actor: Actor,
  info = "",
  tx?: ClientSession,
): Promise<Order> {
  async function run(session: ClientSession) {
    const o = await Orders.findOne({
      id,
      ...(actor.admin || actor.internal ? {} : { user: actor.user }),
    }).session(session);
    check(o, "Order not found", 404);
    check(
      nextStatus[o.status]?.includes(status),
      "Invalid order transition",
      409,
    );
    check(
      actor.internal ||
        (status !== "Confirmed" &&
          status !== "Refunded" &&
          (actor.admin || ["Cancelled", "Return Requested"].includes(status))),
      "Not permitted",
      403,
    );
    if (status === "Return Requested") {
      check(
        +o.history.at(-1)!.at > Date.now() - 7 * 86400000 && info,
        "Return window closed or missing reason",
      );
      await Returns.updateOne(
        { order: id },
        { $set: { user: o.user, reason: info } },
        { upsert: true, session },
      );
    }
    if (status === "Cancelled" || status === "Returned") {
      await inventory(id, o.lines, 1, session);
      if (o.code) {
        await Redemptions.deleteOne({ order: id }, { session });
        await Coupons.updateOne(
          { code: o.code },
          { $inc: { used: -1 } },
          { session },
        );
      }
    }
    if (status === "Shipped") {
      check(info, "Enter tracking number");
      o.tracking = info;
    }
    if (actor.admin)
      await Logs.create([{ user: actor.user, action: status, target: id }], {
        session,
      });
    o.status = status;
    o.history.push({ status, at: new Date() });
    await o.save({ session });
    await notify(o, session);
    return o;
  }
  return tx ? run(tx) : transaction(run);
}
export async function expire() {
  await db();
  const old = await Orders.find({
    status: "Pending Payment",
    expires: { $lte: new Date() },
  }).limit(60);
  for (const o of old)
    await transition(o.id, "Cancelled", { user: o.user, internal: true }).catch(
      (e) => {
        if (!(e instanceof Failure && e.status === 409)) throw e;
      },
    );
}
function razor<T>(path: string, body?: unknown, key?: string) {
  return remote<T>("https://api.razorpay.com/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: basic("RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"),
      "Content-Type": "application/json",
      ...(key ? { "X-Refund-Idempotency": key } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}
export async function paymentOrder(id: string, user: string) {
  const o = await Orders.findOne({
    id,
    user,
    status: "Pending Payment",
    expires: { $gt: new Date() },
  });
  check(o, "Order is no longer payable");
  if (!o.gateway) {
    const newOrder = await razor<{ id: string }>("orders", {
      receipt: id,
      amount: o.total,
      currency: "INR",
    });
    await Orders.updateOne(
      { id, gateway: { $exists: false }, status: "Pending Payment" },
      { $set: { gateway: newOrder.id } },
    );
  }
  const row = await Orders.findOne({ id, status: "Pending Payment" });
  check(row?.gateway, "Payment not available");
  return {
    order_id: row.gateway,
    key: env("RAZORPAY_KEY_ID"),
    amount: row.total,
    currency: "INR",
  };
}
export const payment = z.object({
  id: z.string().regex(/^pay_\w+$/),
  order_id: z.string(),
  amount: z.int(),
  currency: z.literal("INR"),
  status: z.literal("captured"),
});
export const verifySignature = (
  message: string,
  signature: string,
  secret: string,
) => equal(sign(message, secret), signature);
export async function capture(p: z.infer<typeof payment>, event: string) {
  await transaction(async (session) => {
    if (await Events.exists({ key: event }).session(session)) return;
    const o = await Orders.findOne({ gateway: p.order_id }).session(session);
    check(o && p.amount === o.total, "Payment mismatch");
    if (!o.paid) {
      await Payments.create(
        [{ order: o.id, payment: p.id, amount: p.amount }],
        { session },
      );
      o.paid = p.id;
      await o.save({ session });
      if (o.status === "Cancelled")
        await Refunds.create(
          [{ order: o.id, status: "pending", amount: o.total }],
          { session },
        );
      else
        await transition(
          o.id,
          "Confirmed",
          { user: o.user, internal: true },
          "",
          session,
        );
    } else check(o.paid === p.id, "Payment conflict", 409);
    await Events.create([{ key: event }], { session });
  });
}
export async function verify(
  id: string,
  user: string,
  pid: string,
  sig: string,
) {
  const o = await Orders.findOne({ id, user });
  check(
    o?.gateway &&
      verifySignature(o.gateway + "|" + pid, sig, env("RAZORPAY_KEY_SECRET")),
    "Invalid payment signature",
  );
  const p = payment.parse(await razor("payments/" + pid));
  check(p.id === pid && p.order_id === o.gateway, "Payment mismatch");
  await capture(p, "callback:" + pid);
}
export async function refund(id: string, staff: string) {
  const o = await Orders.findOne({
    id,
    status: { $in: ["Cancelled", "Returned"] },
  });
  check(o?.paid, "Only captured payments can be refunded");
  const record = await Refunds.findOneAndUpdate(
    { order: id },
    { $setOnInsert: { status: "pending", amount: o.total } },
    { upsert: true, returnDocument: "after" },
  );
  const r = record?.ref
    ? await razor<{ id: string; status: string }>("refunds/" + record.ref)
    : await razor<{ id: string; status: string }>(
        "payments/" + o.paid + "/refund",
        { amount: o.total, receipt: id },
        id,
      );
  await finishRefund(id, o.paid, r.id, r.status, o.total, staff);
}
export async function finishRefund(
  id: string,
  pid: string,
  ref: string,
  status: string,
  amount: number,
  staff: string,
) {
  await transaction(async (session) => {
    const o = await Orders.findOne({ id, paid: pid, total: amount }).session(
      session,
    );
    check(o, "Refund mismatch");
    if (o.status === "Refunded") return;
    check(
      await Refunds.updateOne(
        { order: id },
        { $set: { ref, status } },
        { session },
      ).then((r) => r.matchedCount),
      "Missing refund request",
    );
    await Orders.updateOne({ id }, { $set: { refund: status } }, { session });
    await Logs.create(
      [{ user: staff, action: "refund " + status, target: id }],
      { session },
    );
    if (status === "processed")
      await transition(
        id,
        "Refunded",
        { user: staff, internal: true },
        "",
        session,
      );
  });
}
export async function invoice(o: Order) {
  const { PDFDocument, StandardFonts } = await import("pdf-lib"),
    pdf = await PDFDocument.create(),
    font = await pdf.embedFont(StandardFonts.Helvetica);
  let page = pdf.addPage(),
    y = 785;
  const write = (s: string) => {
    if (y < 60) {
      page = pdf.addPage();
      y = 785;
    }
    page.drawText(s.replaceAll("₹", "INR ").replace(/[^ -~]/g, "?"), {
      x: 36,
      y,
      size: 11,
      font,
      maxWidth: 520,
    });
    y -= 32;
  };
  write(brand + " | Invoice " + o.id);
  write(
    o.createdAt.toISOString().slice(0, 10) +
      "   " +
      o.method +
      " / " +
      o.status,
  );
  write(o.address.name + ", " + o.address.city + " " + o.address.pin);
  for (const l of o.lines)
    write(
      l.sku +
        " " +
        l.name +
        " / " +
        l.color +
        " x " +
        l.qty +
        "    " +
        money(l.price * l.qty),
    );
  write("Shipping " + money(o.shipping) + "   Discount " + money(o.discount));
  write("Total " + money(o.total) + "   Tax included " + money(o.tax));
  return pdf.save();
}
