import { z } from "zod";
z.config({ jitless: true });
export const brand = process.env.NEXT_PUBLIC_BRAND || "Soundora";
export const url = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
export const money = (n: number) =>
  "₹" + (n / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const slug = z.string().regex(/^[a-z0-9][a-z0-9-]{0,99}$/);
const title = z.string().trim().min(1).max(120);
export const asset = z
  .string()
  .max(500)
  .regex(/^(\/audio\/[-\w.]+|https:\/\/res\.cloudinary\.com\/[\w./-]+)$/);
const count = z.number().int().min(0).max(10000000);
const amount = count.max(100000000);
export const variant = z.object({
  color: title,
  hex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  stock: count,
  image: asset,
});
export const product = z
  .object({
    slug,
    name: title,
    sku: title,
    brand: title,
    category: slug,
    description: z.string().trim().min(1).max(3000),
    short: title,
    images: z.array(asset).min(1).max(10),
    videos: z.array(asset).default([]),
    price: amount.positive(),
    mrp: amount.positive(),
    variants: z.array(variant).min(1).max(16),
    specs: z.record(title, title),
    features: z.array(title),
    rating: z.number().min(0).max(5).default(0),
    reviews: count.default(0),
    sold: count.default(0),
    warranty: title,
    tags: z.array(title),
    featured: z.boolean(),
    status: z.enum(["active", "archived"]),
    seo: z.string().max(220).optional(),
    discount: count.default(0),
  })
  .refine(
    (p) =>
      p.price <= p.mrp &&
      new Set(p.variants.map((v) => v.color)).size === p.variants.length,
    "Check pricing and unique colors",
  )
  .transform((p) => ({
    ...p,
    discount: Math.round(100 * (1 - p.price / p.mrp)),
  }));
export type Product = z.infer<typeof product>;
export const category = z.object({
  slug,
  name: title,
  description: z.string().trim().min(1).max(800),
  image: asset,
  parent: slug.or(z.literal("")).optional(),
  visible: z.boolean(),
});
export const banner = z.object({
  slug,
  headline: title,
  copy: z.string().trim().min(1).max(240),
  image: asset,
  position: count,
  visible: z.boolean(),
});
export const coupon = z
  .object({
    code: z.string().regex(/^[A-Z0-9]{3,24}$/),
    percent: z.boolean(),
    value: amount.positive(),
    minimum: amount,
    maximum: amount,
    expires: z.iso.datetime(),
    limit: count.positive(),
    products: z.array(slug),
    categories: z.array(slug),
  })
  .refine((c) => !c.percent || c.value <= 100);
export const settings = z.object({
  announcement: title,
  pages: z.record(slug, z.string().max(12000)),
  maintenance: z.boolean(),
});
export const pin = z.string().regex(/^[1-9]\d{5}$/);
export const address = z.object({
  name: title,
  mobile: z.string().regex(/^[6-9]\d{9}$/),
  house: title,
  street: title,
  landmark: z.string().max(120).default(""),
  city: title,
  state: title,
  pin,
  type: z.enum(["Home", "Work", "Other"]),
});
export type Address = z.infer<typeof address>;
export const item = z.object({ slug, color: title, qty: count.min(1).max(10) });
export const basket = z.array(item).max(50);
export type Item = z.infer<typeof item>;
export const statuses = [
  "Pending Payment",
  "Confirmed",
  "Processing",
  "Packed",
  "Shipped",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
  "Return Requested",
  "Returned",
  "Refunded",
] as const;
export type Status = (typeof statuses)[number];
export type Coupon = z.infer<typeof coupon>;
export type Category = z.infer<typeof category>;
export type Banner = z.infer<typeof banner>;
export type Settings = z.infer<typeof settings>;
export type Line = Item &
  Pick<Product, "sku" | "name" | "price" | "mrp" | "category"> & {
    image: string;
  };
export type Quote = {
  lines: Line[];
  subtotal: number;
  shipping: number;
  tax: number;
  savings: number;
  total: number;
  discount: number;
  code: string;
};
export type Order = Quote & {
  id: string;
  user: string;
  address: Address;
  method: "COD" | "Razorpay";
  status: Status;
  history: { status: Status; at: Date }[];
  tracking?: string;
  eta: Date;
  expires: Date;
  gateway?: string;
  paid?: string;
  refund?: string;
  createdAt: Date;
};
export const review = z.object({
  slug,
  stars: z.coerce.number().int().min(1).max(5),
  body: z.string().trim().min(1).max(1200),
  images: z.array(asset).max(4),
});
export const pages: Record<string, string> = {
  about:
    "We design audio equipment for the everyday moments between your first call and your last track.",
  contact:
    "For order support, open My orders and choose an order. For other questions, email support@soundora.example.",
  faqs: "How do I track an order?\nOpen My orders after signing in. Tracking appears once your order ships.\n\nCan I cancel?\nYou can cancel before packing.\n\nHow can I return a product?\nRequest a return from your order within seven days of delivery.",
  warranty:
    "Keep your invoice for service. Warranty length is listed for each model and covers manufacturing defects.",
  privacy:
    "We use your contact details for sign-in and delivery. We share necessary details with our payment and shipping providers. Manage saved details and marketing preferences from your account.",
  terms:
    "Prices are in INR including applicable taxes. Orders are subject to stock and delivery availability.",
  shipping:
    "Standard delivery takes around 3–5 business days. Shipping costs ₹79 on orders of ₹999 or less. Orders above ₹999 ship free.",
  returns:
    "Request a return within seven days of delivery. Keep the packaging and accessories. Refunds are processed after inspection.",
};
export type Site = {
  categories: Category[];
  settings: Settings;
  banners: Banner[];
};
export const same = (a: Item, b: Item) =>
  a.slug === b.slug && a.color === b.color;
export function merge(a: Item[], b: Item[]) {
  const list = a.map((x) => ({ ...x }));
  for (const x of b) {
    const y = list.find((v) => same(x, v));
    if (y) y.qty = Math.min(10, y.qty + x.qty);
    else list.push({ ...x });
  }
  return basket.parse(list);
}
