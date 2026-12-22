import Link from "next/link";
export default function Missing() {
  return (
    <section className="wrap section">
      <h1>404 · Page not found</h1>
      <Link href="/shop">Explore the shop →</Link>
    </section>
  );
}
