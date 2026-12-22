import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ShieldCheck,
  Truck,
  RefreshCcw,
  Headset,
} from "lucide-react";
import { catalog, site, reviews } from "@/features/catalog";
import { Hero } from "@/components/home/hero";
import { Rail, Recent } from "@/components/products/cards";
import { type Category, money } from "@/lib/contracts";
function Categories({ list }: { list: Category[] }) {
  return (
    <div className="categories">
      {list.map((c) => (
        <Link key={c.slug} href={"/category/" + c.slug}>
          <Image width={220} height={220} src={c.image} alt="" />
          <b>
            {c.name
              .replace("True Wireless ", "")
              .replace("Wireless ", "")
              .replace("Bluetooth ", "")}
          </b>
        </Link>
      ))}
    </div>
  );
}
export default async function Home() {
  const { categories, banners } = await site();
  const [hero, best, fresh, deals, featured, quotes] = await Promise.all([
    catalog({ ids: banners.map((b) => b.slug).join(",") }),
    catalog({ sort: "Popularity" }, 8),
    catalog({ tag: "New Arrival" }, 8),
    catalog({ tag: "Limited Offer" }, 8),
    catalog({ featured: "1" }, 8),
    reviews(),
  ]);
  const slides = banners.flatMap((b) =>
    hero.items
      .filter((p) => p.slug === b.slug)
      .map((product) => ({ ...b, product })),
  );
  return (
    <>
      <Hero slides={slides} />
      <section className="wrap section">
        <div className="between heading">
          <h2>Shop by Category</h2>
          <Link className="more" href="/categories">
            View all <ArrowRight size={17} />
          </Link>
        </div>
        <Categories list={categories.slice(0, 6)} />
      </section>
      <Rail items={best.items} title="Best Sellers" href="/best-sellers" />
      <div className="promos wrap">
        {[0, 2, 3].map(
          (i) =>
            categories[i] && (
              <Link key={i} href={"/category/" + categories[i].slug}>
                <div>
                  <h2>{categories[i].name}</h2>
                  <span className="more">
                    Explore <ArrowRight size={17} />
                  </span>
                </div>
                <Image
                  width={360}
                  height={360}
                  src={categories[i].image}
                  alt=""
                />
              </Link>
            ),
        )}
      </div>
      <Rail items={fresh.items} title="New Arrivals" href="/new-arrivals" />
      <Rail items={deals.items} title="Limited Time Deals" href="/offers" />
      <Rail
        items={featured.items}
        title="Featured Products"
        href="/shop?featured=1"
      />
      <section className="wrap section">
        <h2>Shop by Price</h2>
        <div className="four">
          {[1000, 2500, 5000, 10000].map((n) => (
            <Link className="panel between" key={n} href={"/shop?max=" + n}>
              Up to {money(n * 100)} <ArrowRight size={17} />
            </Link>
          ))}
        </div>
      </section>
      <section className="wrap section">
        <h2>Why Choose Us</h2>
        <div className="four">
          {[Truck, ShieldCheck, RefreshCcw, Headset].map((Icon, i) => (
            <div key={i} className="flex gap-3 items-center">
              <Icon color="#ff5c00" />
              {
                [
                  "Free shipping above ₹999",
                  "Manufacturer warranty",
                  "7-day returns",
                  "Dedicated support",
                ][i]
              }
            </div>
          ))}
        </div>
      </section>
      {!!quotes.length && (
        <section className="wrap section">
          <h2>Customer Reviews</h2>
          <div className="two">
            {quotes.slice(0, 2).map((q, i) => (
              <blockquote key={i} className="panel">
                <em>{"★".repeat(q.stars)}</em>
                <p>“{q.body}”</p>
                <b>{q.name}</b>
              </blockquote>
            ))}
          </div>
        </section>
      )}
      <Recent />
    </>
  );
}
