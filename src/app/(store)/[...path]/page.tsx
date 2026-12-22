import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Grid2X2, List } from "lucide-react";
import { catalog, site, sorts } from "@/features/catalog";
import { Card } from "@/components/products/cards";
import { pages, brand } from "@/lib/contracts";
import { Brands, db } from "@/models";
type Props = {
  params: Promise<{ path: string[] }>;
  searchParams: Promise<Record<string, string>>;
};
const titles: Record<string, string> = {
  shop: "Shop",
  categories: "Categories",
  brands: "Brands",
  "new-arrivals": "New Arrivals",
  "best-sellers": "Best Sellers",
  offers: "Offers",
  search: "Search",
  support: "Help Center",
  maintenance: "Back soon",
  about: "About us",
  faqs: "FAQs",
  privacy: "Privacy policy",
  returns: "Returns and refunds",
  terms: "Terms and conditions",
  shipping: "Shipping policy",
  warranty: "Warranty policy",
  contact: "Contact us",
};
export async function generateMetadata({ params }: Props) {
  const { path } = await params,
    c = (await site()).categories.find((c) => c.slug === path[1]);
  return {
    title: c?.name || titles[path[0]],
    description: c?.description,
    alternates: { canonical: "/" + path.join("/") },
  };
}
export default async function Page({ params, searchParams }: Props) {
  const { path } = await params,
    [key, id] = path,
    { categories, settings } = await site(),
    c = categories.find((t) => t.slug === id);
  if (
    path.length > 2 ||
    (id && key !== "category") ||
    (key === "category" && !c) ||
    (!c && !Object.hasOwn(titles, key))
  )
    notFound();
  const title = c?.name || titles[key];
  const brands = process.env.MONGODB_URI
    ? (await db(), await Brands.distinct("name"))
    : [brand];
  if (key === "categories")
    return (
      <div className="wrap section">
        <h1>{title}</h1>
        <div className="categories mt-8">
          {categories.map((c) => (
            <Link key={c.slug} href={"/category/" + c.slug}>
              <Image width={200} height={200} alt="" src={c.image} />
              {c.name}
            </Link>
          ))}
        </div>
      </div>
    );
  if (key === "brands")
    return (
      <div className="wrap section">
        <h1>Brands</h1>
        {brands.map((b) => (
          <Link
            key={b}
            className="chip"
            href={"/shop?brand=" + encodeURIComponent(b)}
          >
            {b}
          </Link>
        ))}
      </div>
    );
  if (key === "support" || key === "maintenance" || Object.hasOwn(pages, key))
    return (
      <div className="wrap section prose">
        <h1>{title}</h1>
        <p className="whitespace-pre-line">
          {settings.pages[key] || pages[key]}
        </p>
        {key === "support" &&
          [
            "track-order",
            "contact",
            "faqs",
            "warranty",
            "returns",
            "shipping",
          ].map((s) => (
            <Link className="line between" key={s} href={"/" + s}>
              {titles[s] || "Track your order"} →
            </Link>
          ))}
      </div>
    );
  const f = Object.fromEntries(
    Object.entries(await searchParams)
      .filter(([, v]) => typeof v === "string")
      .map(([k, v]) => [k, v.slice(0, 120)]),
  );
  const preset: Record<string, string> = c
    ? { category: c.slug }
    : key === "new-arrivals"
      ? { tag: "New Arrival" }
      : key === "best-sellers"
        ? { sort: "Popularity" }
        : key === "offers"
          ? { tag: "Limited Offer" }
          : {};
  const { items, page, count } = await catalog({
    ...f,
    ...preset,
    ...(f.sort ? { sort: f.sort } : {}),
    ...(c ? { category: c.slug } : {}),
  });
  const href = (k: string, v: string) => {
    const q = new URLSearchParams(f);
    q.delete("page");
    if (v) q.set(k, v);
    else q.delete(k);
    return "/" + path.join("/") + "?" + q;
  };
  const choices: Record<string, string[]> = {
    brand: brands,
    color: [
      "Black",
      "White",
      "Sand",
      "Silver",
      "Navy",
      "Orange",
      "Grey",
      "Blue",
    ],
    rating: ["3", "4", "4.5"],
    discount: ["10", "20", "30", "40", "50"],
    Battery: [
      "12 hours",
      "16 hours",
      "24 hours",
      "32 hours",
      "36 hours",
      "60 hours",
      "120 hours",
    ],
    Connectivity: ["Bluetooth", "USB-C", "3.5 mm"],
    ANC: ["Yes", "No"],
    Resistance: ["IPX5", "None"],
    Bluetooth: ["5.3", "5.4"],
    sort: Object.keys(sorts),
  };
  return (
    <section className="wrap section">
      <div className="crumb">
        <Link href="/">Home</Link> / {title}
      </div>
      <div className={c ? "panel between mb-6" : ""}>
        <div>
          <h1>{title}</h1>
          <p>{c?.description}</p>
        </div>
        {c && <Image src={c.image} width={125} height={125} alt="" />}
      </div>
      <div className="between my-5">
        <b>{count} products</b>
        <div className="row">
          <Link href={href("view", "")} aria-label="Grid view">
            <Grid2X2 />
          </Link>
          <Link href={href("view", "list")} aria-label="List view">
            <List />
          </Link>
        </div>
      </div>
      <div className="listing">
        <details open className="filters">
          <summary>Filters & sort</summary>
          <form className="stack" key={JSON.stringify(f)}>
            <input
              aria-label="Search"
              name="q"
              placeholder="Search"
              defaultValue={f.q}
            />
            {!c && (
              <select
                aria-label="Category"
                name="category"
                defaultValue={f.category}
              >
                <option value="">All categories</option>
                {categories.map((t) => (
                  <option key={t.slug} value={t.slug}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
            <div className="row">
              {["min", "max"].map((k) => (
                <input
                  key={k}
                  name={k}
                  aria-label={k + " price"}
                  placeholder={k + " ₹"}
                  min={0}
                  type="number"
                  defaultValue={f[k]}
                />
              ))}
            </div>
            <label>
              <input type="checkbox" name="stock" defaultChecked={!!f.stock} />{" "}
              In stock only
            </label>
            {Object.entries(choices).map(([k, list]) => (
              <select
                key={k}
                aria-label={k}
                name={k}
                defaultValue={f[k] || preset[k]}
              >
                <option value="">
                  {k === "ANC"
                    ? "Noise cancellation"
                    : k === "Resistance"
                      ? "Water resistance"
                      : k === "sort"
                        ? "Sort by"
                        : k}
                </option>
                {list.map((s) => (
                  <option key={s} value={s}>
                    {s}
                    {k === "rating"
                      ? "+ stars"
                      : k === "discount"
                        ? "% or more"
                        : ""}
                  </option>
                ))}
              </select>
            ))}
            <button className="btn primary">Apply filters</button>
          </form>
        </details>
        <div>
          <div className="mb-4">
            {Object.entries(f).map(
              ([k, v]) =>
                v &&
                k !== "page" && (
                  <Link className="chip" key={k} href={href(k, "")}>
                    {k} · {v} ×
                  </Link>
                ),
            )}
            <Link href={"/" + path.join("/")}>Clear all</Link>
          </div>
          <div className={f.view === "list" ? "list stack" : "grid-products"}>
            {items.map((p) => (
              <Card key={p.slug} p={p} />
            ))}
          </div>
          {!items.length && (
            <p>No matches. Try another search or clear your filters.</p>
          )}
          <div className="row mt-8">
            {page > 1 && (
              <Link href={href("page", String(page - 1))}>← Previous</Link>
            )}{" "}
            Page {page}{" "}
            {page * 12 < count && (
              <Link href={href("page", String(page + 1))}>Next →</Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
