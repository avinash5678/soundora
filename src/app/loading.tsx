export default function Loading() {
  return (
    <div aria-label="Loading" className="wrap section four">
      {[1, 2, 3, 4].map((n) => (
        <div key={n} className="panel h-80 animate-pulse" />
      ))}
    </div>
  );
}
