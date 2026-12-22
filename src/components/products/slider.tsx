"use client";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as Slider } from "swiper";
import { type Product } from "@/lib/contracts";
import { Card } from "./cards";
export default function Carousel({
  items,
  onReady,
}: {
  items: Product[];
  onReady: (s: Slider) => void;
}) {
  return (
    <Swiper onSwiper={onReady} rewind slidesPerView="auto" spaceBetween={18}>
      {items.map((p) => (
        <SwiperSlide key={p.slug}>
          <Card p={p} />
        </SwiperSlide>
      ))}
    </Swiper>
  );
}
