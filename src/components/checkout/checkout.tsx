"use client";
import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  type Address,
  brand,
  type Order,
  money,
  address,
} from "@/lib/contracts";
import { useQuote, Totals } from "../cart/cart";
import { api, save, useShop, warn } from "@/stores/shop";
import { AddressFields, Action } from "../shared/forms";
import { Button } from "../ui/button";
import { useRouter } from "next/navigation";
type Provider = {
  new (options: Record<string, unknown>): {
    open: () => void;
    on: (event: string, fn: () => void) => void;
  };
};
declare global {
  interface Window {
    Razorpay?: Provider;
  }
}
type Navigation = ReturnType<typeof useRouter>;
function success(router: Navigation, id: string, clear = true) {
  if (clear) save({ cart: [], code: "" });
  sessionStorage.removeItem("attempt");
  router.replace("/payment-success?id=" + id);
}
async function pay(router: Navigation, id: string, clear: boolean) {
  const opts = await api("payment", { id });
  if (!window.Razorpay)
    await new Promise<void>((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://checkout.razorpay.com/v1/checkout.js";
      s.onload = () => resolve();
      s.onerror = () => reject(Error("Payment service unavailable"));
      document.head.appendChild(s);
    });
  if (!window.Razorpay) throw Error("Checkout unavailable");
  const failed = () => router.replace("/payment-failed?id=" + id);
  const r = new window.Razorpay({
    ...opts,
    name: brand,
    theme: { color: "#ff5c00" },
    modal: { ondismiss: failed },
    handler: async (result: Record<string, string>) => {
      try {
        await api("confirm", { ...result, id });
        success(router, id, clear);
      } catch {
        failed();
      }
    },
  });
  r.open();
}
export function Checkout({
  saved,
  preview,
  online,
}: {
  saved: Address[];
  preview: boolean;
  online: boolean;
}) {
  const router = useRouter();
  const { cart, code, ready } = useShop(),
    { data: q, error } = useQuote(),
    [step, go] = useState(2),
    [a, set] = useState<Address>(),
    [index, select] = useState(0),
    [busy, wait] = useState(false),
    [method, choose] = useState(online ? "Razorpay" : "COD");
  if (!ready) return <p>Loading…</p>;
  if (!cart.length)
    return <Link href="/shop">Your cart is empty. Shop now →</Link>;
  if (preview)
    return (
      <section className="wrap section narrow stack">
        <h1>Order preview</h1>
        <p>
          Demo store · Shipping and payments are unavailable. No order has been
          placed.
        </p>
        {q?.lines.map((l) => (
          <div className="between line" key={l.slug + l.color}>
            <Link href={"/product/" + l.slug}>
              {l.name} · {l.color} × {l.qty}
            </Link>
            <strong>{money(l.price * l.qty)}</strong>
          </div>
        ))}
        {q ? (
          <div className="panel">
            <Totals q={q} />
          </div>
        ) : (
          error?.message || "Calculating…"
        )}
        <Button asChild>
          <Link href="/cart">Edit cart</Link>
        </Button>
        <Link href="/shop">Continue shopping →</Link>
      </section>
    );
  async function submit() {
    if (!q) return;
    wait(true);
    try {
      const signature = JSON.stringify([cart, code, a, method, q.total]),
        prior = JSON.parse(sessionStorage.getItem("attempt") || "null"),
        id = prior?.signature === signature ? prior.id : crypto.randomUUID();
      sessionStorage.setItem("attempt", JSON.stringify({ signature, id }));
      const order = await api("order", {
        cart,
        code,
        address: a,
        method,
        expected: q.total,
        id,
      });
      if (order.status === "Pending Payment") await pay(router, id, true);
      else if (order.status === "Cancelled") {
        sessionStorage.removeItem("attempt");
        throw Error("Order expired. Review and submit again.");
      } else success(router, id);
    } catch (e) {
      warn(e);
      wait(false);
    }
  }
  return (
    <div className="wrap section narrow stack">
      <h1>Checkout</h1>
      <p>✓ Signed in · Step {step} of 5</p>
      {step === 2 ? (
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const v = address.parse(
                Object.fromEntries(new FormData(e.currentTarget)),
              );
              const { message } = await api("delivery", { pin: v.pin });
              toast.success(message);
              set(v);
              go(3);
            } catch (e) {
              warn(e);
            }
          }}
        >
          <h2>Delivery address</h2>
          {saved.length > 0 && (
            <select
              aria-label="Saved addresses"
              value={index}
              onChange={(e) => {
                set(undefined);
                select(+e.target.value);
              }}
            >
              {saved.map((v, i) => (
                <option key={i} value={i}>
                  {v.house}, {v.city}
                </option>
              ))}
              <option value={saved.length}>New address</option>
            </select>
          )}
          <AddressFields key={index} value={a || saved[index]} />
          <Button>Review order</Button>
        </form>
      ) : (
        <>
          <h2>{step === 3 ? "Order summary" : "Payment"}</h2>
          <p>
            {a?.name} · {a?.house}, {a?.street}, {a?.city} {a?.pin}
          </p>
          {q?.lines.map((l) => (
            <div key={l.slug + l.color} className="between">
              {l.name} · {l.color} × {l.qty}
              <b>{money(l.price * l.qty)}</b>
            </div>
          ))}
          {q ? <Totals q={q} /> : error?.message || "Calculating…"}
          {step === 4 && (
            <>
              <select
                aria-label="Payment method"
                value={method}
                onChange={(e) => choose(e.target.value)}
              >
                {online && (
                  <option value="Razorpay">
                    UPI, cards, net banking or wallets
                  </option>
                )}
                <option value="COD">Cash on delivery</option>
              </select>
            </>
          )}
          <Button
            variant="accent"
            disabled={busy || !q}
            onClick={() => (step === 3 ? go(4) : submit())}
          >
            {step === 3
              ? "Continue to payment"
              : busy
                ? "Processing…"
                : "Place order"}
          </Button>
          <button disabled={busy} onClick={() => go(step - 1)}>
            Back
          </button>
        </>
      )}
    </div>
  );
}
export function OrderCard({ o, admin = false }: { o: Order; admin?: boolean }) {
  const router = useRouter();
  return (
    <article className="panel stack break-words">
      <div className="between">
        <h3>{o.status}</h3>
        <b>{money(o.total)}</b>
      </div>
      <small>
        {o.id} · {o.method} ·{" "}
        {new Date(o.createdAt).toLocaleDateString("en-IN")}
      </small>
      {admin && (
        <p>
          {o.address.name} · {o.address.mobile}
          <br />
          {o.address.house}, {o.address.street}, {o.address.landmark},{" "}
          {o.address.city}, {o.address.state} {o.address.pin}
        </p>
      )}
      {o.lines.map((l) => (
        <div key={l.slug + l.color}>
          <Link href={"/product/" + l.slug}>
            {l.name} · {l.color} × {l.qty}
          </Link>
        </div>
      ))}
      <details>
        <summary>Track order & details</summary>
        {o.history.map((h, i) => (
          <div className="line" key={i}>
            {h.status} · {new Date(h.at).toLocaleString("en-IN")}
          </div>
        ))}
        <p>
          Estimated delivery · {new Date(o.eta).toLocaleDateString("en-IN")}
        </p>
        {o.tracking && <p>Tracking number · {o.tracking}</p>}
        <Totals q={o} />
      </details>
      {o.refund && <b>Refund · {o.refund}</b>}
      {o.status === "Pending Payment"
        ? !admin && (
            <Button onClick={() => pay(router, o.id, false).catch(warn)}>
              Retry payment
            </Button>
          )
        : (o.paid || o.method === "COD") && (
            <a href={"/api/invoice/" + o.id}>Download invoice ↓</a>
          )}
      {["Pending Payment", "Confirmed", "Processing"].includes(o.status) && (
        <button
          onClick={async () => {
            if (confirm("Cancel this order?"))
              try {
                await api("status", { id: o.id, status: "Cancelled" });
                router.refresh();
              } catch (e) {
                warn(e);
              }
          }}
        >
          Cancel order
        </button>
      )}
      {o.status === "Delivered" && !admin && (
        <Action
          label="Request return"
          action="status"
          fields={{ id: o.id, status: "Return Requested" }}
        >
          <input name="info" placeholder="Reason for return" required />
        </Action>
      )}
    </article>
  );
}
