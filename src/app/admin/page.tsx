import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { current } from "@/features/auth";
import { clean, site } from "@/features/catalog";
import { nextStatus } from "@/features/orders";
import {
  Products,
  Orders,
  Users,
  Categories,
  Banners,
  Coupons,
  Logs,
  Reviews,
  SiteSettings,
  Returns,
  Subscribers,
} from "@/models";
import { statuses, brand, money } from "@/lib/contracts";
import { Editor, Export, Staff } from "@/components/admin/editor";
import { Sales } from "@/components/admin/chart";
import { OrderCard } from "@/components/checkout/checkout";
import { Action } from "@/components/shared/forms";
async function Overview() {
  const [monthly, total, customers, products, latest, top, low, returns] =
    await Promise.all([
      Orders.aggregate<{ month: string; sales: number }>([
        {
          $match: {
            status: { $nin: ["Cancelled", "Returned", "Refunded"] },
            $or: [
              { paid: { $exists: true } },
              { method: "COD", status: "Delivered" },
            ],
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
            sales: { $sum: "$total" },
          },
        },
        { $sort: { _id: 1 } },
        { $project: { month: "$_id", sales: { $divide: ["$sales", 100] } } },
      ]),
      Orders.countDocuments(),
      Users.countDocuments(),
      Products.countDocuments(),
      Orders.find().sort("-createdAt").limit(6),
      Products.find().sort("-sold").limit(6),
      Products.find({ "variants.stock": { $lt: 5 } }).limit(30),
      Orders.countDocuments({ status: "Return Requested" }),
    ]);
  return (
    <>
      <div className="four">
        {Object.entries({
          Revenue: money(
            Math.round(monthly.reduce((a, x) => a + x.sales, 0) * 100),
          ),
          Orders: total,
          Customers: customers,
          Products: products,
          "Pending returns": returns,
        }).map(([k, v]) => (
          <div className="panel" key={k}>
            {k}
            <h3>{v}</h3>
          </div>
        ))}
      </div>
      <h3>Monthly sales · INR</h3>
      <Sales data={monthly} />
      <div className="two">
        <div>
          <h3>Recent orders</h3>
          {latest.map((o) => (
            <Link
              className="line between"
              href={"/admin?t=orders&q=" + o.id}
              key={o.id}
            >
              {o.status} · {money(o.total)}
            </Link>
          ))}
        </div>
        <div>
          <h3>Best sellers</h3>
          {top.map((p) => (
            <p key={p.slug}>
              {p.name} · {p.sold}
            </p>
          ))}
        </div>
      </div>
      <h3>Low stock</h3>
      {low.map((p) => (
        <p key={p.slug}>
          {p.name} ·{" "}
          {p.variants
            .filter((v) => v.stock < 5)
            .map((v) => v.color + " " + v.stock)
            .join(", ")}
        </p>
      ))}
    </>
  );
}
const blank = {
  products: {
    name: "",
    slug: "",
    sku: "",
    brand,
    category: "",
    description: "",
    short: "",
    images: [],
    videos: [],
    price: 0,
    mrp: 0,
    variants: [{ color: "Black", hex: "#111111", stock: 0, image: "" }],
    specs: { Includes: "" },
    features: [],
    warranty: "1 year",
    tags: [],
    featured: false,
    status: "active",
    seo: "",
  },
  categories: {
    slug: "",
    name: "",
    description: "",
    image: "",
    parent: "",
    visible: true,
  },
  banners: {
    slug: "",
    headline: "",
    copy: "",
    image: "",
    position: 0,
    visible: true,
  },
  coupons: {
    code: "",
    percent: true,
    value: 10,
    minimum: 0,
    maximum: 0,
    limit: 100,
    products: [],
    categories: [],
    expires: "2030-01-01T00:00:00.000Z",
  },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const u = await current();
  if (!u) redirect("/login?back=/admin");
  if (u.role === "Customer") notFound();
  const {
      t = "overview",
      q = "",
      status = "",
      page = "1",
    } = Object.fromEntries(
      Object.entries(await searchParams).filter(
        ([, v]) => typeof v === "string",
      ),
    ),
    p = Math.max(1, Math.floor(+page || 1)),
    offset = (p - 1) * 50,
    superuser = u.role === "Super Admin";
  const data =
    t === "products"
      ? await Products.find().skip(offset).limit(50).lean()
      : t === "categories"
        ? await Categories.find().skip(offset).limit(50).lean()
        : t === "banners"
          ? await Banners.find().skip(offset).limit(50).lean()
          : t === "coupons"
            ? await Coupons.find().skip(offset).limit(50).lean()
            : t === "settings"
              ? [
                  (await SiteSettings.findOne({ key: "main" }).lean()) ||
                    (await site()).settings,
                ]
              : [];
  const orders =
    t === "orders"
      ? await Orders.find({
          ...(q
            ? {
                $or: [
                  { id: q },
                  { user: q },
                  { "address.mobile": q },
                  { tracking: q },
                ],
              }
            : {}),
          ...(status ? { status: statuses.find((s) => s === status) } : {}),
        })
          .sort("-createdAt")
          .skip(offset)
          .limit(50)
          .lean()
      : [];
  const users =
    t === "customers"
      ? await Users.find({}, "-totp -lastStep").skip(offset).limit(50).lean()
      : [];
  const reviews =
    t === "reviews"
      ? await Reviews.find().sort("-updatedAt").skip(offset).limit(50).lean()
      : [];
  const logs =
    t === "activity"
      ? await Logs.find().sort("-createdAt").skip(offset).limit(50).lean()
      : t === "returns"
        ? await Returns.find().skip(offset).limit(50).lean()
        : t === "newsletter"
          ? await Subscribers.find().skip(offset).limit(50).lean()
          : [];
  const rows = clean([...data, ...orders, ...users, ...reviews, ...logs]);
  const pageHref = (n: number) =>
    "/admin?" + new URLSearchParams({ t, q, status, page: String(n) });
  return (
    <section className="wrap section stack">
      <h1>Store admin</h1>
      <div>
        {[
          "overview",
          "products",
          "categories",
          "orders",
          "returns",
          "customers",
          "coupons",
          "banners",
          "settings",
          "reviews",
          "newsletter",
          "activity",
        ].map((key) => (
          <Link
            key={key}
            aria-pressed={key === t}
            href={"/admin?t=" + key}
            className="chip capitalize"
          >
            {key}
          </Link>
        ))}
      </div>
      {t === "overview" ? (
        <Overview />
      ) : (
        <>
          <h2 className="capitalize">{t}</h2>
          <Export rows={rows} kind={t} />
          {Object.hasOwn(blank, t) && (
            <Editor
              key={t}
              create
              kind={t}
              entry={blank[t as keyof typeof blank]}
            />
          )}
          {data.map((r, i) => (
            <Editor kind={t} entry={clean(r)} key={t + i + JSON.stringify(r)} />
          ))}
          {t === "orders" && (
            <form className="row">
              <input type="hidden" name="t" value="orders" />
              <input
                name="q"
                aria-label="Search orders"
                defaultValue={q}
                placeholder="Order ID, mobile, customer ID or tracking number"
              />
              <select
                name="status"
                aria-label="Order status"
                defaultValue={status}
              >
                <option value="">All statuses</option>
                {statuses.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <button>Filter</button>
            </form>
          )}
          {orders.map((o) => (
            <div key={o.id} className="stack">
              <OrderCard o={clean(o)} admin />
              {nextStatus[o.status]
                ?.filter(
                  (s) =>
                    ![
                      "Confirmed",
                      "Refunded",
                      "Cancelled",
                      "Return Requested",
                    ].includes(s),
                )
                .map((status) => (
                  <Action
                    key={status}
                    action="status"
                    fields={{ id: o.id, status }}
                    label={"Mark " + status}
                  >
                    {status === "Shipped" && (
                      <input
                        name="info"
                        placeholder="Tracking number"
                        required
                      />
                    )}
                  </Action>
                ))}
              {superuser &&
                o.paid &&
                ["Returned", "Cancelled"].includes(o.status) && (
                  <Action
                    action="manage"
                    fields={{ kind: "refund", data: o.id }}
                    label="Process or refresh refund"
                  />
                )}
            </div>
          ))}
          {users.map((a) => (
            <details key={a.key}>
              <summary>
                {a.name} · {a.email || a.mobile} · {a.role}
              </summary>
              <Link href={"/admin?t=orders&q=" + a.key}>View orders →</Link>
              {superuser && a.role !== "Super Admin" && (
                <Staff id={a.key} role={a.role} suspended={a.suspended} />
              )}
            </details>
          ))}
          {reviews.map((r) => (
            <div className="panel" key={String(r._id)}>
              {r.slug} · {r.body}
              <Action
                action="manage"
                fields={{
                  kind: "moderate",
                  data: { user: r.user, slug: r.slug, approved: !r.approved },
                }}
                label={r.approved ? "Hide" : "Publish"}
              />
            </div>
          ))}
          {logs.map((l, i) => (
            <pre className="whitespace-pre-wrap break-all" key={i}>
              {JSON.stringify(l, null, 2)}
            </pre>
          ))}
          {!rows.length && <p>No records</p>}
          <div className="between">
            {p > 1 && <Link href={pageHref(p - 1)}>Previous</Link>}
            {rows.length === 50 && <Link href={pageHref(p + 1)}>Next</Link>}
          </div>
        </>
      )}
    </section>
  );
}
