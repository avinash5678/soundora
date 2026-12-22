"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="wrap section">
      <h1>We couldn’t load this page.</h1>
      <button onClick={reset}>Try again</button>
    </section>
  );
}
