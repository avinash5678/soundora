import { url, pages } from "@/lib/contracts";
import { site, configured } from "@/features/catalog";
import { samples } from "@/features/samples";
import { Products } from "@/models";
export const dynamic = "force-dynamic";
export default async function sitemap() {
  const { categories } = await site(),
    p = configured()
      ? await Products.find({ status: "active" }, "slug").lean()
      : samples;
  return [
    "",
    "shop",
    "categories",
    "brands",
    "offers",
    "best-sellers",
    "new-arrivals",
    "support",
    ...Object.keys(pages),
    ...categories.map((c) => "category/" + c.slug),
    ...p.map((x) => "product/" + x.slug),
  ].map((path) => ({ url: url + "/" + path }));
}
