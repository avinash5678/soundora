// @vitest-environment jsdom
import { it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Favorite, Price } from "../src/components/products/cards";
import { samples } from "../src/features/samples";
import { add, get } from "../src/stores/shop";
it("toggles wishlist and merges cart quantities by color", () => {
  const p = samples[0];
  render(
    <>
      <Favorite p={p} />
      <Price p={p} />
    </>,
  );
  expect(screen.getByText("₹7,999")).toBeTruthy();
  const b = screen.getByRole("button", { name: "Wishlist" });
  fireEvent.click(b);
  expect(get().wish).toEqual([p.slug]);
  fireEvent.click(b);
  expect(get().wish).toEqual([]);
  add(p, "Black", 1, false);
  add(p, "Black", 2, false);
  expect(get().cart[0].qty).toBe(3);
});
