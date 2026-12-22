"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { toast } from "sonner";
import { merge, type Item, type Product } from "@/lib/contracts";
export async function api<T = Record<string, string>>(
  action: string,
  body: unknown = {},
): Promise<T> {
  const r = await fetch("/api/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await r.json();
  if (!r.ok) throw Error(data.error || "Please try again");
  return data;
}
export const warn = (e: unknown) =>
  toast.error(e instanceof Error ? e.message : "Please try again");
type State = {
  cart: Item[];
  wish: string[];
  recent: string[];
  compare: string[];
  code: string;
  owner: string;
  mergeId: string;
  drawer: string;
  quick?: Product;
  ready: boolean;
};
const empty = {
  cart: [],
  wish: [],
  code: "",
  owner: "",
  mergeId: "",
  compare: [],
  recent: [],
};
export const useShop = create<State>()(
  persist((): State => ({ ...empty, drawer: "", ready: false }), {
    name: "soundora-v1",
    skipHydration: true,
    partialize: ({ cart, wish, code, owner, mergeId, compare, recent }) => ({
      cart,
      wish,
      code,
      owner,
      mergeId,
      compare,
      recent,
    }),
  }),
);
export const set = useShop.setState,
  get = useShop.getState;
export const open = (drawer = "", quick?: Product) => set({ drawer, quick });
let pending = Promise.resolve();
export function save(change: Partial<State>) {
  set(change);
  const { cart, wish, owner } = get();
  if (owner)
    pending = pending
      .then(async () => {
        await api("sync", { cart, wish });
      })
      .catch((e) => {
        warn(e);
      });
}
export async function hydrate(user: string) {
  await useShop.persist.rehydrate();
  if (get().owner && get().owner !== user) set(empty);
  if (user) {
    const { cart, wish, owner, mergeId } = get(),
      id = mergeId || crypto.randomUUID();
    set({ mergeId: id });
    const data = await api<{ cart: Item[]; wish: string[] }>("sync", {
      cart: owner ? [] : cart,
      wish: owner ? [] : wish,
      merge: id,
    });
    set({ ...data, owner: user, mergeId: "" });
  }
  set({ ready: true });
}
export function add(p: Product, color: string, qty = 1, show = true) {
  try {
    const cart = merge(get().cart, [{ slug: p.slug, color, qty }]);
    if (
      cart.find((x) => x.slug === p.slug && x.color === color)!.qty >
      (p.variants.find((v) => v.color === color)?.stock || 0)
    )
      throw Error("Insufficient stock");
    save({ cart });
    if (show) open("cart");
    return true;
  } catch (e) {
    warn(e);
    return false;
  }
}
export function toggle(slug: string, key: "wish" | "compare" = "wish") {
  const items = get()[key],
    has = items.includes(slug);
  if (!has && items.length >= (key === "wish" ? 100 : 4))
    return toast.error("List full");
  save({ [key]: has ? items.filter((i) => i !== slug) : [...items, slug] });
  toast.success(
    (has ? "Removed from " : "Added to ") +
      (key === "wish" ? "wishlist" : "comparison"),
  );
}
