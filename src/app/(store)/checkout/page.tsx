import { redirect } from "next/navigation";
import { current } from "@/features/auth";
import { Addresses } from "@/models";
import { clean } from "@/features/catalog";
import { Checkout } from "@/components/checkout/checkout";
export default async function Page() {
  const u = await current();
  if (!u) redirect("/login?back=/checkout");
  return (
    <Checkout
      preview={!process.env.SERVICEABLE_PINS && !process.env.SHIPROCKET_EMAIL}
      saved={clean(await Addresses.find({ user: u.key }).lean())}
      online={
        !!process.env.RAZORPAY_KEY_ID && !!process.env.RAZORPAY_KEY_SECRET
      }
    />
  );
}
