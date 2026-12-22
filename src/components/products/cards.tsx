"use client";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowUpRight,
  Eye,
  Heart,
  Plus,
  Star,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import type { Swiper as Slider } from "swiper";
import { type Product, money } from "@/lib/contracts";
import { add, open, toggle, useShop } from "@/stores/shop";
export function useItems(ids: string[]) {
  return useQuery({
    queryKey: ["products", ids],
    enabled: ids.length > 0,
    queryFn: async () => {
      const r = await fetch("/api/products?ids=" + ids.join(","));
      if (!r.ok) throw Error("Unable to load products");
      const { items }: { items: Product[] } = await r.json();
      return ids.flatMap((id) => items.filter((i) => i.slug === id));
    },
  });
}
export function Price({ p }: { p: Product }) {
  return (
    <div className="flex items-center flex-wrap gap-2">
      <strong>{money(p.price)}</strong>
      {p.discount > 0 && (
        <>
          <s className="muted text-sm">{money(p.mrp)}</s>
          <span className="deal">{p.discount}% off</span>
        </>
      )}
    </div>
  );
}
export function Colors({
  p,
  i,
  select,
}: {
  p: Product;
  i: number;
  select: (i: number) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      {p.variants.map((v, j) => (
        <button
          type="button"
          key={j}
          aria-label={v.color}
          title={v.color}
          aria-pressed={i === j}
          className="swatch"
          style={{ background: v.hex }}
          onClick={() => select(j)}
        />
      ))}
    </div>
  );
}
export function Favorite({ p }: { p: Product }) {
  const liked = useShop((s) => s.wish.includes(p.slug));
  return (
    <button
      aria-label="Wishlist"
      aria-pressed={liked}
      onClick={() => toggle(p.slug)}
      className="round"
    >
      <Heart size={19} fill={liked ? "#ff5c00" : "none"} />
    </button>
  );
}
export function Card({ p }: { p: Product }) {
  const [i, select] = useState(0),
    v = p.variants[i],
    href = "/product/" + p.slug;
  return (
    <article className="card">
      <div className="photo">
        <Link href={href}>
          <Image width={360} height={360} src={v.image} alt={p.name} />
          <Image
            width={360}
            height={360}
            src={p.images.find((x) => x !== v.image) || v.image}
            alt=""
          />
        </Link>
        {(!v.stock || p.tags[0]) && (
          <span className="badge">{v.stock ? p.tags[0] : "Out of Stock"}</span>
        )}
        <Favorite p={p} />
        <button
          className="peek round"
          aria-label="Quick view"
          onClick={() => open("quick", p)}
        >
          <Eye size={19} />
        </button>
      </div>
      <div className="details">
        <div className="between muted text-xs">
          <span>{p.brand}</span>
          <span className="flex gap-1 items-center">
            <Star size={14} color="#ff5c00" fill="#ff5c00" />
            {p.rating.toFixed(1)} ({p.reviews})
          </span>
        </div>
        <h3>
          <Link href={href}>{p.name}</Link>
        </h3>
        <Price p={p} />
        <div className="between mt-4">
          <Colors p={p} i={i} select={select} />
          <button
            className="round black"
            disabled={!v.stock}
            aria-label={"Add " + p.name + " to cart"}
            onClick={() => add(p, v.color)}
          >
            <Plus size={18} />
          </button>
        </div>
      </div>
    </article>
  );
}
const Carousel = dynamic(() => import("./slider"), {
  ssr: false,
  loading: () => <div className="rail-placeholder" />,
});
export function Rail({
  items,
  title,
  href,
}: {
  items: Product[];
  title: string;
  href?: string;
}) {
  const [slider, setSlider] = useState<Slider>();
  const ref = useRef<HTMLElement>(null),
    [visible, reveal] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          reveal(true);
          observer.disconnect();
        }
      },
      { rootMargin: "160px" },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [items.length]);
  if (!items.length) return null;
  return (
    <section ref={ref} className="wrap section">
      <div className="between heading">
        <h2>{title}</h2>
        <div className="flex gap-2 items-center">
          {href && (
            <Link className="more" href={href}>
              View all <ArrowUpRight size={16} />
            </Link>
          )}
          {items.length > 4 && (
            <>
              <button
                aria-label="Previous products"
                className="round"
                onClick={() => slider?.slidePrev()}
              >
                <ChevronLeft />
              </button>
              <button
                aria-label="Next products"
                className="round"
                onClick={() => slider?.slideNext()}
              >
                <ChevronRight />
              </button>
            </>
          )}
        </div>
      </div>
      {visible ? (
        <Carousel items={items} onReady={setSlider} />
      ) : (
        <div className="rail-placeholder" />
      )}
    </section>
  );
}
export function Recent() {
  const ids = useShop((s) => s.recent),
    { data } = useItems(ids);
  return data ? <Rail items={data} title="Recently viewed" /> : null;
}
