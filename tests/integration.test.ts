import { beforeAll, afterAll, expect, it, vi } from "vitest";
import { randomUUID, randomBytes } from "node:crypto";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import {
  db,
  Products,
  OTP,
  Orders,
  Events,
  Refunds,
  Users,
  Sessions,
} from "../src/models";
import { samples } from "../src/features/samples";
import { catalog, matches } from "../src/features/catalog";
import { priceCart } from "../src/features/pricing";
import { sign } from "../src/lib/server";
import {
  consume,
  generate,
  issue,
  privileged,
  login,
  current,
  logout,
} from "../src/features/auth";
import { customer } from "../src/features/customer";
import { manage } from "../src/features/admin";
import {
  createOrder,
  transition,
  expire,
  verifySignature,
  capture,
  invoice,
  finishRefund,
} from "../src/features/orders";
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => ({ value: jar.get(k) }),
    set: (k: string, v: string) => jar.set(k, v),
    delete: (k: string) => jar.delete(k),
  }),
}));
let repl: MongoMemoryReplSet;
const p = samples[0],
  cart = [{ slug: p.slug, color: "Black", qty: 1 }];
const order = () => ({
  cart,
  code: "",
  expected: p.price,
  method: "COD" as const,
  id: randomUUID(),
  address: {
    name: "Customer",
    mobile: "9876543210",
    house: "1",
    street: "Main",
    landmark: "",
    city: "Pune",
    state: "MH",
    pin: "411001",
    type: "Home" as const,
  },
});
beforeAll(async () => {
  repl = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  process.env.MONGODB_URI = repl.getUri("unit_sample");
  for (const k of [
    "AUTH_SECRET",
    "OTP_SECRET",
    "RESEND_API_KEY",
    "EMAIL_FROM",
    "RAZORPAY_KEY_ID",
    "RAZORPAY_KEY_SECRET",
  ])
    process.env[k] = randomBytes(32).toString("hex");
  process.env.SERVICEABLE_PINS = "411001";
  await db();
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  await Products.insertMany(samples);
});
afterAll(async () => {
  await mongoose.disconnect();
  await repl?.stop();
});
it("filters by color, ANC and price and tolerates a mistyped term", async () => {
  expect(matches(p, "headphnes")).toBe(true);
  const result = await catalog({
    category: p.category,
    ANC: "Yes",
    max: "7999",
    color: "Black",
  });
  expect(result.count).toBe(2);
  expect((await catalog({ page: "2" })).items).toHaveLength(12);
});
it("prices eligible lines in paise with discount cap", () => {
  const q = priceCart(cart, samples, {
    code: "TEN",
    percent: true,
    value: 10,
    minimum: 0,
    maximum: 10000,
    expires: "2099-01-01T00:00:00.000Z",
    limit: 1,
    categories: [p.category],
    products: [],
  });
  expect(q.total).toBe(p.price - 10000);
  expect(q.shipping).toBe(0);
  expect(() => priceCart([{ ...cart[0], qty: 10 }], samples)).toThrow();
});
it("limits OTP attempts, rejects replay and revokes sessions", async () => {
  let code = "";
  vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
    code = JSON.parse(String(init.body)).text.match(/\d{6}/)[0];
    return Response.json({});
  });
  try {
    expect(generate()).toMatch(/^\d{6}$/);
    const to = "test@example.org";
    await issue(to, "ip");
    await expect(issue(to, "ip")).rejects.toThrow("30 seconds");
    expect((await OTP.findOne())?.digest).not.toEqual(code);
    await consume(to, code, "ip");
    await expect(consume(to, code, "ip")).rejects.toThrow();
    await login(to);
    const u = await current();
    expect(u?.email).toBe(to);
    expect(privileged(u!, true)).toBe(false);
    expect(privileged({ ...u!, role: "Admin" }, false)).toBe(false);
    await expect(manage(u!, {})).rejects.toThrow("Forbidden");
    await logout(true);
    expect(await Sessions.countDocuments()).toBe(0);
    await Users.updateOne({ key: u!.key }, { $set: { suspended: true } });
    await expect(login(to)).rejects.toThrow();
    await issue(to, "ip");
    for (let i = 0; i < 5; i++)
      await expect(consume(to, "000000", "ip")).rejects.toThrow();
    await expect(consume(to, code, "ip")).rejects.toThrow();
    await OTP.updateMany({}, { $set: { expires: new Date(0), tries: 0 } });
    await expect(consume(to, code, "ip")).rejects.toThrow();
  } finally {
    vi.unstubAllGlobals();
  }
});
it("merges a guest cart only once and protects staff commands", async () => {
  const u = await Users.create({ key: randomUUID(), role: "Customer" });
  const sync = { cart, wish: [p.slug], merge: randomUUID() };
  await customer("sync", sync, u);
  expect(await customer("sync", sync, u)).toEqual({ cart, wish: [p.slug] });
  const staff = await Users.create({ key: randomUUID(), role: "Admin" });
  await expect(
    manage(staff, {
      kind: "staff",
      data: { key: u.key, role: "Admin", suspended: false },
    }),
  ).rejects.toThrow("Super Admin");
  const entry = JSON.parse(
    JSON.stringify(await Products.findOne({ slug: p.slug })),
  );
  await manage(staff, {
    kind: "products",
    data: { ...entry, short: "Test description" },
  });
  await expect(
    manage(staff, { kind: "products", data: entry }),
  ).rejects.toThrow("Product has changed");
});
it("reserves the final unit once, reuses order IDs, guards ownership and restores stock", async () => {
  await Products.updateOne(
    { slug: p.slug },
    { $set: { "variants.0.stock": 1 } },
  );
  const a = order(),
    b = order();
  const results = await Promise.allSettled([
    createOrder("buyer", a),
    createOrder("buyer", b),
  ]);
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  const winner = results[0].status === "fulfilled" ? a : b;
  const o = await createOrder("buyer", winner);
  expect(await Orders.countDocuments()).toBe(1);
  expect((await invoice(o)).length).toBeGreaterThan(500);
  await expect(
    transition(o.id, "Cancelled", { user: "other" }),
  ).rejects.toThrow();
  await expect(
    transition(o.id, "Processing", { user: "buyer" }),
  ).rejects.toThrow();
  await transition(o.id, "Cancelled", { user: "buyer" });
  expect((await Products.findOne({ slug: p.slug }))?.variants[0].stock).toBe(1);
});
it("authenticates signatures, deduplicates captured events and records one refund", async () => {
  const secret = randomUUID(),
    s = sign("order_1|pay_1", secret);
  expect(verifySignature("order_1|pay_1", s, secret)).toBe(true);
  expect(verifySignature("order_2|pay_1", s, secret)).toBe(false);
  const o = await createOrder("buyer", { ...order(), method: "Razorpay" });
  await Orders.updateOne({ id: o.id }, { $set: { gateway: "order_1" } });
  const info = {
    id: "pay_1",
    order_id: "order_1",
    amount: o.total,
    currency: "INR" as const,
    status: "captured" as const,
  };
  await expect(capture({ ...info, amount: 1 }, "bad")).rejects.toThrow();
  await capture(info, "one");
  await capture(info, "one");
  expect(await Events.countDocuments()).toBe(1);
  await transition(o.id, "Cancelled", { user: "buyer" });
  await Refunds.create({ order: o.id, status: "pending", amount: o.total });
  await finishRefund(o.id, info.id, "rfnd_1", "processed", o.total, "staff");
  await finishRefund(o.id, info.id, "rfnd_1", "processed", o.total, "staff");
  expect((await Orders.findOne({ id: o.id }))?.status).toBe("Refunded");
});
it("releases expired reservations", async () => {
  const o = await createOrder("buyer", { ...order(), method: "Razorpay" });
  await Orders.updateOne({ id: o.id }, { $set: { expires: new Date(0) } });
  await expire();
  expect((await Orders.findOne({ id: o.id }))?.status).toBe("Cancelled");
});
