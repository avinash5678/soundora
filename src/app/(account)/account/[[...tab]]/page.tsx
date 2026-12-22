import { redirect } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { current } from "@/features/auth";
import { Addresses, Orders, Reviews, Coupons } from "@/models";
import { clean } from "@/features/catalog";
import { OrderCard } from "@/components/checkout/checkout";
import { Action, AddressFields } from "@/components/shared/forms";
import { Enroll } from "@/components/admin/editor";
import { Profile, WriteReview, LinkContact } from "@/components/account";
import { money } from "@/lib/contracts";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ tab?: string[] }>;
  searchParams: Promise<{ id?: string; result?: string }>;
}) {
  const u = await current(),
    tab = (await params).tab?.[0] || "profile";
  if (!u) redirect("/login?back=/account/" + encodeURIComponent(tab));
  const { id, result } = await searchParams,
    user = u.key;
  const [orders, addresses, reviews, coupons] = await Promise.all([
    Orders.find({ user, ...(typeof id === "string" ? { id } : {}) })
      .sort("-createdAt")
      .limit(100)
      .lean(),
    Addresses.find({ user }).lean(),
    Reviews.find({ user }).lean(),
    Coupons.find({ expires: { $gt: new Date().toISOString() } }).lean(),
  ]);
  return (
    <section className="wrap section">
      <h1>My account</h1>
      <div className="my-6">
        {[
          "profile",
          "orders",
          "addresses",
          "reviews",
          "coupons",
          "security",
        ].map((t) => (
          <Link
            key={t}
            className="chip capitalize"
            aria-pressed={tab === t}
            href={"/account/" + t}
          >
            {t}
          </Link>
        ))}
        <Link className="chip" href="/wishlist">
          Wishlist
        </Link>
        {u.role !== "Customer" && (
          <Link className="chip" href="/admin">
            Admin
          </Link>
        )}
      </div>
      <div className="stack max-w-2xl">
        {tab === "profile" && (
          <>
            {u.photo && (
              <Image width={90} height={90} src={u.photo} alt="Profile" />
            )}
            <b>Verified · {[u.email, u.mobile].filter(Boolean).join(" · ")}</b>
            {process.env.OTP_SECRET &&
              u.role === "Customer" &&
              (!u.email || !u.mobile) && <LinkContact mobile={!u.mobile} />}
            <Profile
              uploads={!!process.env.CLOUDINARY_API_SECRET}
              name={u.name}
              photo={u.photo}
              notifications={u.notifications}
            />
            <Action action="logout" label="Log out" leave />
          </>
        )}
        {tab === "orders" && (
          <>
            {result && orders[0] && (
              <h2>
                {orders[0].status === "Confirmed"
                  ? "Order confirmed"
                  : orders[0].status === "Pending Payment"
                    ? "Payment incomplete"
                    : orders[0].status}
              </h2>
            )}
            {!orders.length
              ? "No orders found"
              : orders.map((o) => <OrderCard key={o.id} o={clean(o)} />)}
          </>
        )}
        {tab === "addresses" && (
          <>
            {addresses.map((a) => (
              <details key={a.id}>
                <summary>
                  {a.type} · {a.city}
                </summary>
                <Action
                  action="address"
                  fields={{ id: a.id }}
                  label="Update address"
                >
                  <AddressFields value={clean(a)} />
                </Action>
                <Action
                  action="remove-address"
                  fields={{ id: a.id }}
                  label="Delete address"
                />
              </details>
            ))}
            <Action action="address" label="Add address">
              <AddressFields />
            </Action>
          </>
        )}
        {tab === "reviews" && (
          <>
            {reviews.map((r) => (
              <p key={r.slug}>
                {r.slug} · {r.approved ? "Published" : "In moderation"} ·{" "}
                {r.body}
              </p>
            ))}
            {!orders.some((o) => o.status === "Delivered")
              ? "Review your purchases after delivery."
              : Array.from(
                  new Set(
                    orders
                      .filter((o) => o.status === "Delivered")
                      .flatMap((o) => o.lines.map((l) => l.slug)),
                  ),
                ).map((s) => (
                  <details key={s}>
                    <summary>{s}</summary>
                    <WriteReview slug={s} />
                  </details>
                ))}
          </>
        )}
        {tab === "coupons" &&
          (coupons.length
            ? coupons.map((c) => (
                <p key={c.code}>
                  {c.code} · {c.percent ? c.value + "%" : money(c.value)} off ·
                  Minimum {money(c.minimum)}
                </p>
              ))
            : "No active coupons")}
        {tab === "security" && (
          <>
            <Action action="logout-all" label="Log out everywhere" leave />
            {u.role === "Customer" && (
              <>
                {process.env.OTP_SECRET && <Enroll />}
                <Action action="delete-account" label="Delete my account" leave>
                  <p>
                    Deletion is permanent. Order records are retained. Type
                    DELETE to confirm.
                  </p>
                  <input
                    aria-label="Type DELETE"
                    name="confirm"
                    pattern="DELETE"
                    required
                  />
                </Action>
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}
