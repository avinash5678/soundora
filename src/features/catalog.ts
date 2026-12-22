import {
  Products,
  Banners,
  Categories,
  SiteSettings,
  Reviews,
  db,
} from "../models";
import { pages, type Product, type Site } from "../lib/contracts";
import { redis } from "../lib/server";
import { sampleSite, samples } from "./samples";
import { cache } from "react";
export const configured = () => !!process.env.MONGODB_URI;
export const clean = <T>(v: T): T => JSON.parse(JSON.stringify(v));
export const site = cache(async (): Promise<Site> => {
  if (!configured()) return sampleSite;
  await db();
  const r = redis(),
    hit = await r?.get<Site>("site");
  if (hit) return hit;
  const [categories, banners, settings] = await Promise.all([
    Categories.find({ visible: true }).lean(),
    Banners.find({ visible: true }).sort("position").lean(),
    SiteSettings.findOne({ key: "main" }).lean(),
  ]);
  const data = clean({
    categories,
    banners,
    settings: settings || {
      announcement: "Free shipping on orders above ₹999",
      pages,
      maintenance: false,
    },
  });
  await r?.set("site", data, { ex: 120 });
  return data;
});
export type Filters = Record<string, string>;
export const sorts: Record<string, [string, 1 | -1]> = {
  Featured: ["featured", -1],
  Popularity: ["sold", -1],
  "Price ↑": ["price", 1],
  "Price ↓": ["price", -1],
  Newest: ["createdAt", -1],
  "Highest rated": ["rating", -1],
  "Maximum discount": ["discount", -1],
};
function near(a: string, b: string) {
  if (a.includes(b)) return true;
  if (b.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (const x of a) {
    const row = [prev[0] + 1];
    for (let j = 0; j < b.length; j++)
      row.push(
        Math.min(prev[j + 1] + 1, row[j] + 1, prev[j] + Number(x !== b[j])),
      );
    prev = row;
  }
  return prev[b.length] <= 1;
}
export function matches(p: Product, q: string) {
  const words = [p.name, p.brand, p.category, p.short]
    .join(" ")
    .toLowerCase()
    .split(/[^a-z0-9]+/);
  return q
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .every((s) => words.some((w) => near(w, s)));
}
export async function catalog(f: Filters = {}, size = 12) {
  const page = Math.min(5000, Math.max(1, Math.floor(Number(f.page) || 1))),
    skip = (page - 1) * size;
  const [k, d] = Object.hasOwn(sorts, f.sort) ? sorts[f.sort] : sorts.Featured;
  const q = f.q?.slice(0, 70).trim(),
    ids = f.ids?.split(",").slice(0, 120);
  const spec = [
    "Battery",
    "Connectivity",
    "ANC",
    "Resistance",
    "Bluetooth",
  ].filter((k) => f[k]);
  const min = Math.max(0, Number(f.min) || 0) * 100,
    max = (f.max ? Number(f.max) || 0 : 1000000) * 100,
    rating = Number(f.rating) || 0,
    discount = Number(f.discount) || 0;
  const valid = (p: Product) =>
    p.status === "active" &&
    (!ids || ids.includes(p.slug)) &&
    (!f.category || p.category === f.category) &&
    (!f.brand || p.brand === f.brand) &&
    (!f.tag || p.tags.includes(f.tag)) &&
    (!f.featured || p.featured) &&
    p.variants.some(
      (v) => (!f.color || v.color === f.color) && (!f.stock || v.stock > 0),
    ) &&
    p.price >= min &&
    p.price <= max &&
    p.rating >= rating &&
    p.discount >= discount &&
    spec.every((k) => p.specs[k] === f[k]) &&
    (!q || matches(p, q));
  if (!configured()) {
    const all = samples
      .filter(valid)
      .sort(
        (a, b) =>
          d * (Number(a[k as keyof Product]) - Number(b[k as keyof Product])),
      );
    return { items: all.slice(skip, skip + size), count: all.length, page };
  }
  await db();
  const filter: Record<string, unknown> = {
    status: "active",
    price: { $gte: min, $lte: max },
    rating: { $gte: rating },
    discount: { $gte: discount },
  };
  if (ids) filter.slug = { $in: ids };
  if (f.category) filter.category = f.category;
  if (f.brand) filter.brand = f.brand;
  if (f.featured) filter.featured = true;
  if (f.tag) filter.tags = f.tag;
  if (f.stock || f.color)
    filter.variants = {
      $elemMatch: {
        ...(f.stock ? { stock: { $gt: 0 } } : {}),
        ...(f.color ? { color: f.color } : {}),
      },
    };
  for (const key of spec) filter["specs." + key] = f[key];
  if (q) {
    const index = process.env.ATLAS_SEARCH_INDEX;
    if (index) {
      const results = await Products.aggregate([
        {
          $search: {
            index,
            text: {
              query: q,
              path: ["name", "brand", "category", "short"],
              fuzzy: { maxEdits: 1 },
            },
          },
        },
        { $match: filter },
        {
          $facet: {
            items: [
              ...(f.sort ? [{ $sort: { [k]: d } }] : []),
              { $skip: skip },
              { $limit: size },
            ],
            total: [{ $count: "n" }],
          },
        },
      ]);
      return {
        items: clean(results[0].items as Product[]),
        count: Number(results[0].total[0]?.n || 0),
        page,
      };
    }
    const candidates = await Products.find(
      filter,
      "name brand category short slug",
    )
      .limit(2000)
      .lean();
    filter.slug = {
      $in: candidates.filter((p) => matches(p, q)).map((p) => p.slug),
    };
  }
  const [items, count] = await Promise.all([
    Products.find(filter)
      .sort({ [k]: d, _id: 1 })
      .skip(skip)
      .limit(size)
      .lean(),
    Products.countDocuments(filter),
  ]);
  return { items: clean(items), count, page };
}
export const one = cache(async (slug: string) =>
  /^[a-z0-9-]{1,100}$/.test(slug)
    ? (await catalog({ ids: slug }, 1)).items[0]
    : undefined,
);
export async function reviews(slug?: string) {
  if (!configured())
    return slug
      ? []
      : [
          {
            name: "Anika",
            stars: 5,
            body: "The Aero Max made my train commute so much quieter. I can finally listen to podcasts at a normal volume.",
            images: [] as string[],
          },
          {
            name: "Dev",
            stars: 5,
            body: "I keep the Boom Go on my desk. It fills the whole room without taking up much space.",
            images: [] as string[],
          },
        ];
  await db();
  return clean(
    await Reviews.find(
      { approved: true, ...(slug ? { slug } : {}) },
      "name stars body images",
    )
      .sort("-createdAt")
      .limit(16)
      .lean(),
  );
}
