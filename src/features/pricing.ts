import {
  type Item,
  type Product,
  type Coupon,
  type Quote,
  merge,
} from "../lib/contracts";
export function priceCart(
  cart: Item[],
  products: Product[],
  coupon?: Coupon,
): Quote {
  const lines = merge([], cart).map(({ slug, color, qty }) => {
    const p = products.find((x) => x.slug === slug && x.status === "active"),
      v = p?.variants.find((x) => x.color === color);
    if (!p || !v || v.stock < qty)
      throw Error("Item unavailable or insufficient stock");
    return {
      slug,
      color,
      qty,
      sku: p.sku,
      name: p.name,
      price: p.price,
      mrp: p.mrp,
      category: p.category,
      image: v.image,
    };
  });
  const subtotal = lines.reduce((a, l) => a + l.price * l.qty, 0);
  let discount = 0;
  if (coupon) {
    const eligible = lines
      .filter(
        (l) =>
          (!coupon.products.length || coupon.products.includes(l.slug)) &&
          (!coupon.categories.length || coupon.categories.includes(l.category)),
      )
      .reduce((a, l) => a + l.qty * l.price, 0);
    if (
      !eligible ||
      eligible < coupon.minimum ||
      Date.parse(coupon.expires) <= Date.now()
    )
      throw Error("Coupon not applicable");
    discount = Math.min(
      eligible,
      coupon.maximum || eligible,
      coupon.percent
        ? Math.floor((eligible * coupon.value) / 100)
        : coupon.value,
    );
  }
  const shipping = subtotal > 99900 || !subtotal ? 0 : 7900,
    total = subtotal + shipping - discount;
  return {
    lines,
    subtotal,
    discount,
    total,
    shipping,
    tax: Math.round((total * 18) / 118),
    savings: lines.reduce((a, l) => a + (l.mrp - l.price) * l.qty, discount),
    code: coupon?.code || "",
  };
}
