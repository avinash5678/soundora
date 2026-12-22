import { z } from "zod";
import { randomUUID } from "node:crypto";
import { address, asset, basket, merge, review, slug } from "../lib/contracts";
import { check, Failure } from "../lib/server";
import {
  Addresses,
  Carts,
  Orders,
  Reviews,
  Sessions,
  Users,
  Wishes,
  Accounts,
  Subscribers,
  transaction,
  type User,
} from "../models";
import { logout } from "./auth";
export async function customer(action: string, data: unknown, u: User) {
  const user = u.key;
  switch (action) {
    case "sync": {
      const input = z
        .object({
          cart: basket,
          wish: z.array(slug).max(100),
          merge: z.uuid().optional(),
        })
        .parse(data);
      return transaction(async (session) => {
        const cart = await Carts.findOne({ user }).session(session),
          wish = await Wishes.findOne({ user }).session(session);
        const prior = {
          cart:
            cart?.items.map((x) => ({
              slug: x.slug,
              color: x.color,
              qty: x.qty,
            })) || [],
          wish: wish?.items || [],
        };
        if (input.merge && cart?.merged.includes(input.merge)) return prior;
        const items = input.merge ? merge(prior.cart, input.cart) : input.cart,
          likes = input.merge
            ? [...new Set([...prior.wish, ...input.wish])].slice(0, 100)
            : input.wish;
        await Carts.updateOne(
          { user },
          {
            $set: { items },
            ...(input.merge
              ? { $push: { merged: { $each: [input.merge], $slice: -40 } } }
              : {}),
          },
          { session, upsert: true },
        );
        await Wishes.updateOne(
          { user },
          { $set: { items: likes } },
          { session, upsert: true },
        );
        return { cart: items, wish: likes };
      });
    }
    case "profile": {
      const fields = z
        .object({
          name: z.string().trim().min(1).max(80),
          photo: asset.optional(),
          notifications: z.boolean(),
        })
        .parse(data);
      await Users.updateOne({ key: user }, { $set: fields });
      if (u.email) {
        if (fields.notifications)
          await Subscribers.updateOne(
            { email: u.email },
            { $setOnInsert: { email: u.email } },
            { upsert: true },
          );
        else await Subscribers.deleteOne({ email: u.email });
      }
      break;
    }
    case "address": {
      const a = address.extend({ id: z.uuid().optional() }).parse(data);
      if (a.id) await Addresses.updateOne({ user, id: a.id }, { $set: a });
      else await Addresses.create({ ...a, id: randomUUID(), user });
      break;
    }
    case "remove-address":
      await Addresses.deleteOne({
        user,
        id: z.object({ id: z.uuid() }).parse(data).id,
      });
      break;
    case "review": {
      const r = review.parse(data);
      check(
        await Orders.exists({
          user,
          status: "Delivered",
          "lines.slug": r.slug,
        }),
        "Only delivered products can be reviewed",
      );
      await Reviews.updateOne(
        { slug: r.slug, user },
        { $set: { ...r, approved: false, name: u.name || "Verified buyer" } },
        { upsert: true },
      );
      break;
    }
    case "delete-account": {
      check(
        u.role === "Customer" &&
          z.object({ confirm: z.literal("DELETE") }).safeParse(data).success,
        "Cannot delete account",
      );
      check(
        !(await Orders.exists({
          user,
          status: { $nin: ["Delivered", "Cancelled", "Refunded"] },
        })),
        "Resolve active orders first",
      );
      await transaction(async (session) => {
        await Users.deleteOne({ key: user }, { session });
        await Accounts.deleteMany({ user }, { session });
        await Sessions.deleteMany({ user }, { session });
        await Addresses.deleteMany({ user }, { session });
        await Carts.deleteMany({ user }, { session });
        await Wishes.deleteMany({ user }, { session });
        if (u.email)
          await Subscribers.deleteOne({ email: u.email }, { session });
        await Reviews.updateMany(
          { user },
          { $set: { name: "Former customer", user: randomUUID() } },
          { session },
        );
        await Orders.updateMany(
          { user },
          { $set: { user: randomUUID() } },
          { session },
        );
      });
      await logout();
      break;
    }
    default:
      throw new Failure("Unknown action", 404);
  }
  return { ok: true };
}
