import { notFound } from "next/navigation";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { one, catalog, reviews, site } from "@/features/catalog";
import { Buy } from "@/components/products/buy";
import { Rail, Recent } from "@/components/products/cards";
import { url } from "@/lib/contracts";
import Image from "next/image";
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const p = await one((await params).slug);
  if (!p) return {};
  return {
    title: p.name,
    description: p.seo || p.short,
    alternates: { canonical: "/product/" + p.slug },
    openGraph: { title: p.name, images: p.images },
  };
}
export default async function Page({ params }: Props) {
  const p = await one((await params).slug);
  if (!p) notFound();
  const [related, extras, feedback, data] = await Promise.all([
    catalog({ category: p.category }),
    catalog({ category: "audio-accessories" }),
    reviews(p.slug),
    site(),
  ]);
  const schema = [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: p.name,
      sku: p.sku,
      image: p.images.map((i) => new URL(i, url).href),
      description: p.description,
      brand: { "@type": "Brand", name: p.brand },
      offers: {
        "@type": "Offer",
        price: p.price / 100,
        priceCurrency: "INR",
        availability:
          "https://schema.org/" +
          (p.variants.some((v) => v.stock) ? "InStock" : "OutOfStock"),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: ["Home", "Shop", p.name].map((name, i) => ({
        "@type": "ListItem",
        name,
        position: i + 1,
        item: url + ["/", "/shop", "/product/" + p.slug][i],
      })),
    },
  ];
  return (
    <>
      <div className="wrap section">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
          }}
        />
        <div className="crumb">
          <Link href="/">Home</Link> / <Link href="/shop">Shop</Link> / {p.name}
        </div>
        <Buy p={p} />
        <div className="section two">
          <div>
            <h2>Overview</h2>
            <p>{p.description}</p>
            {p.features.map((f) => (
              <div key={f} className="row mt-3">
                <CheckCircle2 size={18} />
                {f}
              </div>
            ))}
            <h3 className="mt-6">What’s in the box</h3>
            {p.specs.Includes}
          </div>
          <div>
            <h2>Specifications</h2>
            {Object.entries(p.specs).map(([k, v]) => (
              <div key={k} className="line between">
                {k}
                <b>{v}</b>
              </div>
            ))}
          </div>
        </div>
        <details>
          <summary>Frequently asked questions</summary>
          <p className="whitespace-pre-line">{data.settings.pages.faqs}</p>
        </details>
        <details open>
          <summary>Customer reviews</summary>
          {!feedback.length
            ? "No written reviews yet"
            : feedback.map((r, i) => (
                <div key={i}>
                  <b>
                    {r.name} · {r.stars}/5
                  </b>
                  <p>{r.body}</p>
                  {r.images.map((s) => (
                    <Image
                      key={s}
                      width={100}
                      height={100}
                      src={s}
                      alt="Customer photo"
                    />
                  ))}
                </div>
              ))}
        </details>
      </div>
      <Rail
        items={related.items.filter((x) => x.slug !== p.slug)}
        title="Related products"
      />
      <Rail
        items={extras.items.filter((x) => x.slug !== p.slug)}
        title="Frequently bought together"
      />
      <Recent />
    </>
  );
}
