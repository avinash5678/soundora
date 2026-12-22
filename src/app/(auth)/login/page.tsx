import { safePath } from "@/features/auth";
import { brand } from "@/lib/contracts";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ back?: string }>;
}) {
  const back = (await searchParams).back;
  const destination = safePath(
    typeof back === "string" && back !== "/login" ? back : "/account",
  );
  const available = Boolean(
    process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET &&
    process.env.MONGODB_URI,
  );
  return (
    <section className="wrap section max-w-md stack">
      <h1>Sign in</h1>
      {available ? (
        <>
          <p>
            Use your Google account to access your {brand} orders and wishlist.
          </p>
          <a
            className="btn primary"
            href={"/api/google/start?back=" + encodeURIComponent(destination)}
          >
            Continue with Google
          </a>
        </>
      ) : (
        <p>Google sign-in is currently unavailable. Please try again later.</p>
      )}
    </section>
  );
}
