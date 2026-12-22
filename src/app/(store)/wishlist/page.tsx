import { Saved } from "@/components/cart/cart";

export default async function Page() {
  return (
    <>
      <section className="wrap section ">
        <h1 className="capitalize mb-8">wishlist</h1>
        <Saved compare={false} />
      </section>
    </>
  );
}
