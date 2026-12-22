import { z } from "zod";
import { parse } from "csv-parse/sync";
import {
  Products,
  Categories,
  Brands,
  Banners,
  SiteSettings,
  Coupons,
  Users,
  Sessions,
  Reviews,
  Logs,
  Orders,
  transaction,
  type User,
} from "../models";
import {
  banner,
  category,
  coupon,
  product,
  settings,
  slug,
} from "../lib/contracts";
import { check, redis, Failure } from "../lib/server";
import { refund } from "./orders";
import { TOTP } from "otpauth";
export const command = z.object({ kind: z.string(), data: z.unknown() });
export async function manage(actor: User, input: unknown) {
  check(actor.role !== "Customer" && !actor.suspended, "Forbidden", 403);
  const { kind, data } = command.parse(input);
  if (kind === "refund") {
    check(actor.role === "Super Admin", "Super Admin required", 403);
    return refund(z.uuid().parse(data), actor.key);
  }
  await transaction(async (session) => {
    let target = "main";
    const opts = { upsert: true, runValidators: true, session };
    switch (kind) {
      case "products":
      case "import": {
        const batch =
          kind === "import"
            ? z
                .array(z.object({ product: z.string() }))
                .min(1)
                .max(250)
                .parse(
                  parse(z.string().max(1000000).parse(data), {
                    columns: true,
                    skip_empty_lines: true,
                    bom: true,
                  }),
                )
                .map((r) => JSON.parse(r.product))
            : [data];
        for (const entry of batch) {
          const p = product.parse(entry);
          target = p.slug;
          const old = await Products.findOne({ slug: p.slug }).session(session);
          if (old) {
            const stamp = z
              .object({ updatedAt: z.iso.datetime() })
              .safeParse(entry);
            check(
              stamp.success &&
                String(old.get("updatedAt").toISOString()) ===
                  stamp.data.updatedAt,
              "Product has changed. Refresh before saving stock.",
              409,
            );
            check(
              old.variants.every((v) =>
                p.variants.some((n) => n.color === v.color),
              ) ||
                !(await Orders.exists({ "lines.slug": p.slug }).session(
                  session,
                )),
              "Keep variants used on orders",
            );
            p.reviews = old.reviews;
            p.rating = old.rating;
            p.sold = old.sold;
          }
          await Products.updateOne({ slug: p.slug }, { $set: p }, opts);
          await Brands.updateOne(
            { name: p.brand },
            { $setOnInsert: { name: p.brand } },
            opts,
          );
        }
        break;
      }
      case "categories": {
        const c = category.parse(data);
        target = c.slug;
        await Categories.updateOne({ slug: c.slug }, { $set: c }, opts);
        break;
      }
      case "banners": {
        const b = banner.parse(data);
        target = b.slug;
        await Banners.updateOne({ slug: b.slug }, { $set: b }, opts);
        break;
      }
      case "settings": {
        const s = settings.parse(data);
        await SiteSettings.updateOne({ key: "main" }, { $set: s }, opts);
        break;
      }
      case "coupons": {
        const c = coupon.parse(data);
        target = c.code;
        await Coupons.updateOne({ code: c.code }, { $set: c }, opts);
        break;
      }
      case "staff": {
        check(actor.role === "Super Admin", "Super Admin required", 403);
        const { key, role, suspended } = z
          .object({
            key: z.string(),
            role: z.enum(["Customer", "Admin", "Super Admin"]),
            suspended: z.boolean(),
          })
          .parse(data);
        const u = await Users.findOne({ key }).session(session);
        check(
          u &&
            u.key !== actor.key &&
            u.role !== "Super Admin" &&
            (role === "Customer" || (u.email && u.totp)),
          "Staff need a verified email and enrolled authenticator. Cannot modify yourself or another super admin.",
        );
        target = key;
        await Users.updateOne(
          { key },
          { $set: { role, suspended } },
          { session },
        );
        await Sessions.deleteMany({ user: key }, { session });
        break;
      }
      case "moderate": {
        const {
          user,
          slug: s,
          approved,
        } = z
          .object({ user: z.string(), slug, approved: z.boolean() })
          .parse(data);
        target = s;
        await Reviews.updateOne(
          { slug: s, user },
          { $set: { approved } },
          { session },
        );
        const list = await Reviews.find({ slug: s, approved: true }).session(
          session,
        );
        await Products.updateOne(
          { slug: s },
          {
            $set: {
              reviews: list.length,
              rating:
                list.reduce((n, r) => n + r.stars, 0) / (list.length || 1),
            },
          },
          { session },
        );
        break;
      }
      default:
        throw new Failure("Unknown command");
    }
    await Logs.create([{ user: actor.key, action: kind, target }], { session });
  });
  await redis()?.del("site");
}
export async function enroll(u: User, data: unknown) {
  check(u.role === "Customer" && u.email, "Only email customers may enroll");
  const { secret, token } = z
    .object({
      secret: z.string().regex(/^[A-Z2-7]{32}$/),
      token: z.string().regex(/^\d{6}$/),
    })
    .parse(data);
  check(
    new TOTP({ secret }).validate({ token }) === 0,
    "Invalid authenticator code",
  );
  check(
    await Users.findOneAndUpdate(
      { key: u.key, totp: { $exists: false }, role: "Customer" },
      { $set: { totp: secret } },
    ),
    "Already enrolled",
  );
}
