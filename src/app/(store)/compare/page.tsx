import { Saved } from "@/components/cart/cart";

export default async function Page() {
  return (
    <>
      <section className="wrap section ">
        <h1 className="capitalize mb-8">compare</h1>
        <Saved compare={true} />
      </section>
    </>
  );
}
