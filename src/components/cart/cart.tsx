"use client";
import Link from "next/link";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { type Quote, type Item, money, merge, same } from "@/lib/contracts";
import { api, save, useShop, warn, toggle } from "@/stores/shop";
import { Card, useItems } from "../products/cards";
import { Button } from "../ui/button";
export function useQuote() {
  const { cart, code } = useShop();
  return useQuery({
    queryKey: ["quote", cart, code],
    enabled: !!cart.length,
    queryFn: () => api<Quote>("quote", { cart, code }),
    retry: false,
  });
}
export function Totals({ q }: { q: Quote }) {
  return (
    <div className="stack">
      {Object.entries({
        Subtotal: q.subtotal,
        Shipping: q.shipping,
        Discount: -q.discount,
        "Tax included": q.tax,
        "You save": q.savings,
        Total: q.total,
      }).map(([label, n]) => (
        <div className="between" key={label}>
          {label}
          <strong>{money(n)}</strong>
        </div>
      ))}
    </div>
  );
}
export function Cart({ drawer = false }: { drawer?: boolean }) {
  const { cart, code, wish, ready } = useShop(),
    { data: q, error, isLoading } = useQuote(),
    { data: items } = useItems(cart.map((x) => x.slug));
  if (!ready) return <p>Loading cart…</p>;
  if (!cart.length)
    return (
      <div className="stack">
        <p>Your cart is empty.</p>
        <Link href="/shop">Explore the shop →</Link>
      </div>
    );
  const change = (a: Item, b?: Item) => {
    try {
      save({
        cart: merge(
          cart.filter((x) => !same(a, x)),
          b ? [b] : [],
        ),
      });
    } catch (e) {
      warn(e);
    }
  };
  return (
    <div className="stack">
      {q && (
        <div>
          {q.shipping
            ? "Add " + money(100000 - q.subtotal) + " for free shipping"
            : "Free shipping unlocked"}
          <progress className="w-full" max={99901} value={q.subtotal} />
        </div>
      )}
      {cart.map((x) => {
        const p = items?.find((p) => p.slug === x.slug);
        return (
          <div key={x.slug + x.color} className="line row">
            {p && (
              <Image
                width={74}
                height={74}
                src={
                  p.variants.find((v) => v.color === x.color)?.image ||
                  p.images[0]
                }
                alt=""
              />
            )}
            <div className="stack grow">
              <div className="between">
                <b>{p?.name || x.slug}</b>
                {p && money(p.price * x.qty)}
              </div>
              <div className="row">
                <select
                  aria-label="Color"
                  value={x.color}
                  onChange={(e) => change(x, { ...x, color: e.target.value })}
                >
                  {p?.variants.map((v) => (
                    <option key={v.color} disabled={!v.stock}>
                      {v.color}
                    </option>
                  ))}
                </select>
                <div className="stepper">
                  <button
                    disabled={x.qty === 1}
                    onClick={() => change(x, { ...x, qty: x.qty - 1 })}
                  >
                    −
                  </button>
                  {x.qty}
                  <button
                    disabled={x.qty >= 10}
                    onClick={() => change(x, { ...x, qty: x.qty + 1 })}
                  >
                    +
                  </button>
                </div>
              </div>
              <div className="between text-sm">
                <button
                  onClick={() => {
                    if (!wish.includes(x.slug)) toggle(x.slug);
                    change(x);
                  }}
                >
                  Save to wishlist
                </button>
                <button onClick={() => change(x)}>Remove</button>
              </div>
            </div>
          </div>
        );
      })}
      {code ? (
        <button onClick={() => save({ code: "" })}>Remove {code} ×</button>
      ) : (
        <form
          className="row"
          onSubmit={async (e) => {
            e.preventDefault();
            const code = String(new FormData(e.currentTarget).get("code"))
              .trim()
              .toUpperCase();
            try {
              await api("quote", { cart, code });
              save({ code });
            } catch (e) {
              warn(e);
            }
          }}
        >
          <input
            aria-label="Coupon"
            placeholder="Coupon code"
            name="code"
            required
          />
          <button>Apply</button>
        </form>
      )}
      {isLoading
        ? "Calculating…"
        : error
          ? error.message
          : q && (
              <>
                <Totals q={q} />
                <Button asChild variant="accent">
                  <Link href="/checkout">Checkout</Link>
                </Button>
              </>
            )}
      {drawer && <Link href="/cart">View full cart →</Link>}
    </div>
  );
}
export function Saved({ compare = false }: { compare?: boolean }) {
  const ids = useShop((s) => (compare ? s.compare : s.wish)),
    { data, isLoading, error } = useItems(ids);
  if (isLoading) return <p>Loading…</p>;
  if (!data?.length)
    return (
      <p>
        {error?.message || "Nothing here yet."}{" "}
        <Link href="/shop">Browse products →</Link>
      </p>
    );
  return (
    <div className="four">
      {data.map((p) => (
        <div key={p.slug}>
          <Card p={p} />
          {compare && (
            <>
              {Object.entries(p.specs).map(([k, v]) => (
                <div key={k} className="line">
                  {k} · {v}
                </div>
              ))}
              <button onClick={() => toggle(p.slug, "compare")}>Remove</button>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
