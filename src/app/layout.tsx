import { GeistSans } from "geist/font/sans";
import "swiper/css";
import "./globals.css";
import { brand, url } from "@/lib/contracts";
import { site } from "@/features/catalog";
import { current } from "@/features/auth";
import { Shell } from "@/components/layout/shell";
export const metadata = {
  metadataBase: new URL(url),
  title: {
    template: "%s | " + brand,
    default: brand + " — Premium headphones, earbuds and speakers",
  },
  description:
    "Explore wireless headphones, portable speakers, earbuds and gaming audio.",
  twitter: { card: "summary_large_image" },
};
export const dynamic = "force-dynamic";
export default async function Root({
  children,
}: {
  children: React.ReactNode;
}) {
  const [data, u] = await Promise.all([site(), current()]);
  return (
    <html lang="en" className={GeistSans.variable}>
      <body>
        <Shell
          site={data}
          user={u?.key || ""}
          admin={!!u && u.role !== "Customer"}
        >
          {children}
        </Shell>
      </body>
    </html>
  );
}
