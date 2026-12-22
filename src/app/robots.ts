import { url } from "@/lib/contracts";
export default function robots() {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/account", "/admin", "/api/", "/checkout", "/cart", "/login"],
    },
    sitemap: url + "/sitemap.xml",
  };
}
