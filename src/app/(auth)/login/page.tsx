import { safePath } from "@/features/auth";
import { Login } from "@/components/auth/login";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ back?: string }>;
}) {
  const back = (await searchParams).back;
  return (
    <Login
      back={safePath(
        typeof back === "string" && back !== "/login" ? back : "/account",
      )}
      google={!!process.env.GOOGLE_CLIENT_ID}
      connected={!!process.env.MONGODB_URI}
    />
  );
}
