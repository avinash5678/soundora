import mongoose, { Schema, type Model, type SchemaDefinition } from "mongoose";
import type { z } from "zod";
import {
  statuses,
  type Product,
  type Category,
  type Banner,
  type Settings,
  type Coupon,
  type Item,
  type Order,
  type Address,
  type review,
} from "../lib/contracts";
const req = { type: String, required: true },
  unique = { ...req, unique: true },
  num = { type: Number, min: 0, required: true },
  ttl = { type: Date, expires: 0, required: true },
  owner = { ...req, index: true },
  mixed = Schema.Types.Mixed;
function model<T>(
  name: string,
  fields: SchemaDefinition,
  indexes: string[][] = [],
): Model<T> {
  const s = new Schema<T>(fields as SchemaDefinition<T>, {
    timestamps: true,
    versionKey: false,
    id: false,
    strict: "throw",
    minimize: false,
  });
  for (const keys of indexes)
    s.index(Object.fromEntries(keys.map((k) => [k, 1 as const])), {
      unique: true,
    });
  return (mongoose.models[name] as Model<T>) || mongoose.model<T>(name, s);
}
export type User = {
  key: string;
  name: string;
  email?: string;
  mobile?: string;
  photo?: string;
  role: "Customer" | "Admin" | "Super Admin";
  suspended: boolean;
  notifications: boolean;
  totp?: string;
  lastStep?: number;
};
export const Users = model<User>("User", {
  key: unique,
  name: String,
  email: { type: String, unique: true, sparse: true },
  mobile: { type: String, unique: true, sparse: true },
  photo: String,
  role: {
    ...req,
    enum: ["Customer", "Admin", "Super Admin"],
    default: "Customer",
  },
  suspended: { type: Boolean, default: false },
  notifications: { type: Boolean, default: false },
  totp: String,
  lastStep: Number,
});
export const Accounts = model<{
  user: string;
  provider: string;
  subject: string;
}>("Account", { user: owner, provider: req, subject: req }, [
  ["provider", "subject"],
]);
export const Sessions = model<{
  user: string;
  token: string;
  expires: Date;
  strong: boolean;
}>("Session", { user: owner, token: unique, expires: ttl, strong: Boolean });
export const OTP = model<{
  key: string;
  digest: string;
  expires: Date;
  sent: Date;
  tries: number;
  sid?: string;
}>("OTPVerification", {
  key: unique,
  digest: req,
  expires: ttl,
  sent: Date,
  tries: num,
  sid: String,
});
export const Limits = model<{ key: string; n: number; expires: Date }>(
  "RateLimit",
  { key: unique, n: Number, expires: ttl },
);
const variant = { color: req, hex: req, image: req, stock: num };
export const Variant = new Schema(variant, { _id: false });
export const Products = model<Product>("Product", {
  slug: unique,
  name: req,
  sku: unique,
  category: owner,
  brand: owner,
  description: req,
  short: req,
  images: [String],
  videos: [String],
  price: { ...num, index: true },
  mrp: num,
  variants: [Variant],
  specs: mixed,
  features: [String],
  rating: Number,
  reviews: Number,
  sold: Number,
  warranty: req,
  tags: [String],
  featured: Boolean,
  status: { ...owner, enum: ["active", "archived"] },
  seo: String,
  discount: Number,
});
Products.schema.index({ status: 1, category: 1, price: 1 });
export const Categories = model<Category>("Category", {
  slug: unique,
  name: req,
  description: req,
  image: req,
  parent: String,
  visible: Boolean,
});
export const Brands = model<{ name: string }>("Brand", { name: unique });
const item = { _id: false, slug: req, color: req, qty: num };
export const Carts = model<{ user: string; items: Item[]; merged: string[] }>(
  "Cart",
  { user: unique, items: [item], merged: [String] },
);
export const Wishes = model<{ user: string; items: string[] }>("Wishlist", {
  user: unique,
  items: [String],
});
const addr = {
  name: req,
  mobile: req,
  house: req,
  street: req,
  landmark: String,
  city: req,
  state: req,
  pin: req,
  type: req,
};
export const Addresses = model<Address & { user: string; id: string }>(
  "Address",
  { ...addr, user: owner, id: unique },
);
export const Orders = model<Order>("Order", {
  id: unique,
  user: owner,
  method: req,
  address: new Schema(addr, { _id: false }),
  lines: {
    type: [
      {
        ...item,
        sku: req,
        name: req,
        price: num,
        mrp: num,
        category: req,
        image: req,
      },
    ],
    immutable: true,
  },
  subtotal: num,
  total: { ...num, immutable: true },
  tax: num,
  shipping: num,
  savings: num,
  discount: num,
  code: String,
  status: { ...owner, enum: statuses },
  history: [{ _id: false, status: req, at: Date }],
  tracking: String,
  eta: Date,
  expires: { type: Date, index: true },
  gateway: { type: String, unique: true, sparse: true },
  paid: String,
  refund: String,
});
export const Payments = model<{
  order: string;
  payment: string;
  amount: number;
}>("Payment", { order: unique, payment: unique, amount: num });
export const Reviews = model<
  z.infer<typeof review> & { user: string; approved: boolean; name: string }
>(
  "Review",
  {
    user: owner,
    slug: owner,
    stars: { ...num, min: 1, max: 5 },
    body: req,
    images: [String],
    approved: Boolean,
    name: String,
  },
  [["user", "slug"]],
);
export const Coupons = model<Coupon & { used: number }>("Coupon", {
  code: unique,
  percent: Boolean,
  value: num,
  minimum: num,
  maximum: num,
  expires: String,
  limit: num,
  products: [String],
  categories: [String],
  used: { type: Number, default: 0 },
});
export const Redemptions = model<{ user: string; order: string; code: string }>(
  "CouponRedemption",
  { user: owner, order: unique, code: req },
  [["user", "code"]],
);
export const Banners = model<Banner>("Banner", {
  slug: unique,
  headline: req,
  copy: req,
  image: req,
  position: num,
  visible: Boolean,
});
export const Notifications = model<{
  user: string;
  order: string;
  message: string;
  sent: boolean;
}>("Notification", { user: owner, order: req, message: req, sent: Boolean });
export const Stock = model<{
  order: string;
  slug: string;
  color: string;
  delta: number;
}>("InventoryTransaction", {
  order: owner,
  slug: owner,
  color: req,
  delta: Number,
});
export const Returns = model<{ order: string; user: string; reason: string }>(
  "ReturnRequest",
  { order: unique, user: owner, reason: req },
);
export const Refunds = model<{
  order: string;
  ref?: string;
  amount: number;
  status: string;
}>("Refund", { order: unique, ref: String, amount: num, status: req });
export const Subscribers = model<{ email: string }>("Newsletter", {
  email: unique,
});
export const SiteSettings = model<Settings & { key: string }>("SiteSettings", {
  key: unique,
  announcement: req,
  pages: mixed,
  maintenance: Boolean,
});
export const Logs = model<{ user: string; action: string; target: string }>(
  "AdminActivityLog",
  { user: owner, action: req, target: req },
);
export const Events = model<{ key: string }>("WebhookEvent", { key: unique });
let connecting: Promise<typeof mongoose> | undefined;
export async function db() {
  if (!process.env.MONGODB_URI) throw new Error("Database is not configured");
  return (connecting ??= mongoose
    .connect(process.env.MONGODB_URI, {
      maxPoolSize: 12,
      serverSelectionTimeoutMS: 6000,
    })
    .catch((e) => {
      connecting = undefined;
      throw e;
    }));
}
export async function transaction<T>(
  fn: (session: mongoose.ClientSession) => Promise<T>,
) {
  return (await db()).connection.transaction(fn);
}
