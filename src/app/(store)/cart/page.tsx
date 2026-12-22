import { Cart } from "@/components/cart/cart";
import { catalog } from "@/features/catalog";
import { Rail } from "@/components/products/cards";
export default async function Page() {
  return (
    <>
      <section className="wrap section narrow">
        <h1 className="capitalize mb-8">cart</h1>
        <Cart />
      </section>
      <Rail items={(await catalog({}, 6)).items} title="Recommended for you" />
    </>
  );
}
