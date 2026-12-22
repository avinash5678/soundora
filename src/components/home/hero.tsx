"use client";
import { useState } from "react";
import { motion, MotionConfig } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronRight, ChevronLeft } from "lucide-react";
import { Button } from "../ui/button";
import { type Banner, type Product, money } from "@/lib/contracts";
export function Hero({
  slides,
}: {
  slides: (Banner & { product: Product })[];
}) {
  const [i, slide] = useState(0),
    b = slides[i];
  if (!b) return null;
  return (
    <MotionConfig reducedMotion="user">
      <section className="hero" aria-label="Featured products">
        <motion.div
          className="scene"
          key={b.slug}
          initial={false}
          animate={{ opacity: 1 }}
          onPanEnd={(_, info) => {
            if (Math.abs(info.offset.x) > 55)
              slide(
                (i + slides.length + (info.offset.x < 0 ? 1 : -1)) %
                  slides.length,
              );
          }}
        >
          <Image
            className={
              b.image.includes("/audio/hero") || b.image.startsWith("https")
                ? "campaign"
                : "cutout"
            }
            src={b.image}
            alt={b.product.name}
            priority
            unoptimized={b.image.startsWith("/audio/")}
            width={1536}
            height={1024}
            draggable={false}
          />
          <div className="wrap hero-inner">
            <div className="intro">
              <div className="eyebrow">
                <i /> {b.product.brand} {b.product.name}
              </div>
              <h1>
                {b.headline.split("\n").map((s, j, all) => (
                  <span key={j}>
                    {j === all.length - 1 && s.endsWith(".") ? (
                      <>
                        {s.slice(0, -1)}
                        <em>.</em>
                      </>
                    ) : (
                      s
                    )}
                  </span>
                ))}
              </h1>
              <p>
                {b.copy}
                {/[.!?]$/.test(b.copy) ? "" : "."}
              </p>
              <div className="starting">
                Starting at <b>{money(b.product.price)}</b>
              </div>
              <div className="flex gap-3">
                <Button asChild variant="accent">
                  <Link href={"/product/" + b.slug}>
                    Shop Now <ArrowRight size={18} />
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href={"/category/" + b.product.category}>
                    Explore Collection
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </motion.div>
        <div className="controls wrap">
          <div className="dots">
            {slides.map((s, j) => (
              <button
                aria-label={"Slide " + (j + 1)}
                key={s.slug}
                aria-pressed={i === j}
                onClick={() => slide(j)}
              />
            ))}
          </div>
          <button
            aria-label="Previous slide"
            className="round"
            onClick={() => slide((i + slides.length - 1) % slides.length)}
          >
            <ChevronLeft />
          </button>
          <button
            aria-label="Next slide"
            className="round"
            onClick={() => slide((i + 1) % slides.length)}
          >
            <ChevronRight />
          </button>
        </div>
      </section>
    </MotionConfig>
  );
}
