"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Scale, Share2, Truck, Star } from "lucide-react";
import { toast } from "sonner";
import { type Product } from "@/lib/contracts";
import { add, api, get, set, toggle, useShop, warn } from "@/stores/shop";
import { Colors, Favorite, Price } from "./cards";
import { Button } from "../ui/button";
export function Buy({ p, quick = false }: { p: Product; quick?: boolean }) {
  const [i, select] = useState(0),
    [index, show] = useState(0),
    [qty, count] = useState(1),
    [zoom, enlarge] = useState(false),
    [delivery, result] = useState("");
  const router = useRouter(),
    compared = useShop((s) => s.compare.includes(p.slug)),
    ready = useShop((s) => s.ready);
  const v = p.variants[i],
    images = Array.from(
      new Set([...p.images, ...p.variants.map((x) => x.image)]),
    );
  useEffect(() => {
    if (ready && !quick)
      set({
        recent: [p.slug, ...get().recent.filter((s) => s !== p.slug)].slice(
          0,
          8,
        ),
      });
  }, [p.slug, ready, quick]);
  return (
    <div className={quick ? "" : "two product"}>
      {!quick && (
        <div>
          <button
            aria-label="Zoom image"
            className={"gallery " + (zoom ? "zoom" : "")}
            onClick={() => enlarge(!zoom)}
          >
            <Image
              priority
              width={720}
              height={720}
              src={images[index]}
              alt={p.name}
            />
          </button>
          <div className="row mt-3">
            {images.map((s, j) => (
              <button
                key={s}
                aria-pressed={j === index}
                className="thumbnail"
                onClick={() => {
                  show(j);
                  const c = p.variants.findIndex((v) => v.image === s);
                  if (c >= 0) select(c);
                }}
              >
                <Image width={76} height={76} src={s} alt={"View " + (j + 1)} />
              </button>
            ))}
          </div>
          {p.videos.map((s) => (
            <video controls src={s} key={s} aria-label="Product video" />
          ))}
        </div>
      )}
      <div className="stack">
        <div className="between">
          <b>{p.brand}</b>
          <Favorite p={p} />
        </div>
        {!quick && <h1>{p.name}</h1>}
        <p>{p.short}</p>
        <div className="row">
          <Star size={16} fill="#ff5c00" color="#ff5c00" />
          {p.rating.toFixed(1)} · {p.reviews} reviews
        </div>
        <Price p={p} />
        <small>
          Inclusive of taxes · <Link href="/offers">See available offers</Link>
        </small>
        <b>Color · {v.color}</b>
        <Colors
          p={p}
          i={i}
          select={(j) => {
            select(j);
            show(images.indexOf(p.variants[j].image));
            count(1);
          }}
        />
        <div className="row">
          <div className="stepper">
            <button disabled={qty <= 1} onClick={() => count(qty - 1)}>
              −
            </button>
            {qty}
            <button
              disabled={qty >= Math.min(10, v.stock)}
              onClick={() => count(qty + 1)}
            >
              +
            </button>
          </div>
          {v.stock ? "In stock" : "Out of stock"}
        </div>
        <div className={"row " + (quick ? "" : "purchase")}>
          <Button disabled={!v.stock} onClick={() => add(p, v.color, qty)}>
            Add to Cart
          </Button>
          <Button
            variant="accent"
            disabled={!v.stock}
            onClick={() => {
              if (add(p, v.color, qty, false)) {
                set({ drawer: "" });
                router.push("/checkout");
              }
            }}
          >
            Buy Now
          </Button>
        </div>
        {!quick && (
          <>
            <div className="row">
              <button
                className="more"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(location.href);
                    toast.success("Link copied");
                  } catch (e) {
                    warn(e);
                  }
                }}
              >
                <Share2 size={16} /> Share
              </button>
              <button
                className="more"
                onClick={() => toggle(p.slug, "compare")}
              >
                <Scale size={17} />
                {compared ? "Remove" : "Compare"}
              </button>
              {compared && <Link href="/compare">View comparison</Link>}
            </div>
            <form
              className="row"
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  result(
                    (
                      await api("delivery", {
                        pin: new FormData(e.currentTarget).get("pin"),
                      })
                    ).message,
                  );
                } catch (e) {
                  warn(e);
                }
              }}
            >
              <Truck />
              <input
                placeholder="Delivery PIN code"
                aria-label="PIN code"
                name="pin"
                required
                pattern="[1-9][0-9]{5}"
              />
              <button>Check</button>
            </form>
            {delivery}
            <small>
              {p.warranty} warranty · <Link href="/returns">7-day returns</Link>
            </small>
          </>
        )}
      </div>
    </div>
  );
}
