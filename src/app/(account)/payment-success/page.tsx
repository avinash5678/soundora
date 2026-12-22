import { redirect } from "next/navigation";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { id } = await searchParams;
  redirect(
    "/account/orders" +
      (id ? "?id=" + encodeURIComponent(id) + "&result=payment-success" : ""),
  );
}
