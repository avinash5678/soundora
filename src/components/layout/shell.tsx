"use client";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Dialog } from "radix-ui";
import { Toaster, toast } from "sonner";
import {
  Heart,
  Search,
  UserRound,
  ShoppingBag,
  ChevronDown,
  Truck,
  X,
  Menu,
  Moon,
  Sun,
  ArrowRight,
} from "lucide-react";
import { type Site, type Product, brand, money } from "@/lib/contracts";
import { api, warn, open, useShop, hydrate } from "@/stores/shop";
import { Cart } from "../cart/cart";
import { Buy } from "../products/buy";
const links = [
  ["Home", "/"],
  ["Shop", "/shop"],
  ["Categories", "/categories"],
  ["New Arrivals", "/new-arrivals"],
  ["Best Sellers", "/best-sellers"],
  ["Offers", "/offers"],
  ["Support", "/support"],
];
function Logo() {
  return (
    <Link className="logo" href="/">
      <svg width="35" height="34" viewBox="0 0 36 34" aria-hidden>
        <g
          stroke="#ff5c00"
          strokeWidth="4.5"
          strokeLinecap="round"
          transform="skewX(-12)"
        >
          {[10, 21, 29, 19, 10].map((h, i) => (
            <path
              key={i}
              d={"M" + (8 + i * 6.6) + " " + (17 - h / 2) + "v" + h}
            />
          ))}
        </g>
      </svg>
      {brand}
    </Link>
  );
}
function Finder({ site }: { site: Site }) {
  const [value, input] = useState(""),
    [q, query] = useState(""),
    router = useRouter();
  useEffect(() => {
    const t = setTimeout(() => query(value.trim()), 260);
    return () => clearTimeout(t);
  }, [value]);
  const result = useQuery({
    queryKey: ["find", q],
    enabled: !!q,
    queryFn: async () => {
      const r = await fetch("/api/products?q=" + encodeURIComponent(q));
      if (!r.ok) throw Error();
      return (await r.json()).items as Product[];
    },
  });
  const recent = JSON.parse(
    localStorage.getItem("searches") || "[]",
  ) as string[];
  function find(term: string) {
    if (term)
      localStorage.setItem(
        "searches",
        JSON.stringify([...new Set([term, ...recent])].slice(0, 5)),
      );
    open();
    router.push("/search?q=" + encodeURIComponent(term));
  }
  return (
    <div className="stack">
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          find(value.trim());
        }}
      >
        <input
          aria-label="Search products"
          autoFocus
          placeholder="Search products"
          maxLength={70}
          value={value}
          onChange={(e) => input(e.target.value)}
        />
        <button aria-label="Submit search">
          <Search />
        </button>
      </form>
      {!q &&
        [recent, ["Headphones", "Earbuds", "Gaming", "Speakers"]].map(
          (list, i) =>
            list.length > 0 && (
              <div key={i}>
                <h3>{i ? "Popular searches" : "Recent searches"}</h3>
                {list.map((t) => (
                  <button key={t} className="chip" onClick={() => find(t)}>
                    {t}
                  </button>
                ))}
              </div>
            ),
        )}
      {site.categories
        .filter((c) => q && c.name.toLowerCase().includes(q.toLowerCase()))
        .map((c) => (
          <Link key={c.slug} href={"/category/" + c.slug}>
            {c.name} →
          </Link>
        ))}
      {result.isFetching
        ? "Searching…"
        : result.isError
          ? "Search unavailable"
          : result.data?.length === 0
            ? "No products found"
            : result.data?.map((p) => {
                const i = p.name.toLowerCase().indexOf(q.toLowerCase());
                return (
                  <Link
                    key={p.slug}
                    className="row"
                    href={"/product/" + p.slug}
                  >
                    <Image width={60} height={60} src={p.images[0]} alt="" />
                    <span>
                      {i < 0 ? (
                        p.name
                      ) : (
                        <>
                          {p.name.slice(0, i)}
                          <mark>{p.name.slice(i, i + q.length)}</mark>
                          {p.name.slice(i + q.length)}
                        </>
                      )}
                    </span>
                    {money(p.price)}
                  </Link>
                );
              })}
    </div>
  );
}
export function Shell({
  children,
  site,
  user,
  admin,
}: {
  children: React.ReactNode;
  site: Site;
  user: string;
  admin: boolean;
}) {
  const [client] = useState(() => new QueryClient()),
    [dark, theme] = useState(false),
    path = usePathname();
  const { drawer, cart, wish, quick } = useShop();
  useEffect(() => {
    hydrate(user).catch(warn);
    theme(localStorage.theme === "dark");
  }, [user]);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
  useEffect(() => {
    open();
  }, [path]);
  const menu = links.map(([label, href]) => (
    <div key={href} className="navlink">
      <Link aria-current={path === href ? "page" : undefined} href={href}>
        {label}
        {label === "Categories" && <ChevronDown size={14} />}
      </Link>
      {label === "Categories" && (
        <div className="mega">
          {site.categories.map((c) => (
            <Link key={c.slug} href={"/category/" + c.slug}>
              {c.name}
            </Link>
          ))}
        </div>
      )}
    </div>
  ));
  return (
    <QueryClientProvider client={client}>
      <Toaster richColors />
      <a className="skip" href="#main">
        Skip to content
      </a>
      <div className="announcement">
        <Truck size={16} color="#ff7225" />
        {site.settings.announcement}
      </div>
      <header>
        <div className="wrap between">
          <button
            className="hamburger"
            aria-label="Open menu"
            onClick={() => open("menu")}
          >
            <Menu />
          </button>
          <Logo />
          <nav>{menu}</nav>
          <div className="actions">
            <button aria-label="Search" onClick={() => open("search")}>
              <Search />
            </button>
            <Link
              href={
                user ? "/account" : "/login?back=" + encodeURIComponent(path)
              }
              aria-label="Account"
            >
              <UserRound />
            </Link>
            <Link aria-label="Wishlist" href="/wishlist">
              <Heart />
              {!!wish.length && <sup>{wish.length}</sup>}
            </Link>
            <button aria-label="Shopping cart" onClick={() => open("cart")}>
              <ShoppingBag />
              <sup>{cart.reduce((s, x) => s + x.qty, 0)}</sup>
            </button>
          </div>
        </div>
      </header>
      <main id="main">
        {site.settings.maintenance && !admin && !path.startsWith("/login") ? (
          <h1 className="wrap section">Back soon for better sound.</h1>
        ) : (
          children
        )}
      </main>
      <footer>
        <div className="wrap">
          <div className="between newsletter">
            <div>
              <h2>Stay in the loop</h2>
              <p>Get new releases and member offers by email.</p>
            </div>
            <form
              className="row"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = e.currentTarget;
                try {
                  await api("newsletter", {
                    email: new FormData(f).get("email"),
                  });
                  toast.success("Subscribed");
                  f.reset();
                } catch (e) {
                  warn(e);
                }
              }}
            >
              <input
                aria-label="Newsletter email"
                name="email"
                required
                type="email"
                placeholder="Your email address"
              />
              <button aria-label="Subscribe">
                <ArrowRight />
              </button>
            </form>
          </div>
          <div className="four">
            <div>
              <Logo />
              <button
                className="row mt-6"
                onClick={() => {
                  localStorage.theme = dark ? "light" : "dark";
                  theme(!dark);
                }}
              >
                {dark ? <Sun /> : <Moon />} {dark ? "Light" : "Dark"} mode
              </button>
            </div>
            {[
              ["Shop", "shop", "categories", "brands", "offers", "compare"],
              [
                "Customer care",
                "support",
                "track-order",
                "faqs",
                "contact",
                "warranty",
              ],
              ["Company", "about", "shipping", "returns", "privacy", "terms"],
            ].map(([name, ...list]) => (
              <div key={name} className="stack">
                <b>{name}</b>
                {list.map((t) => (
                  <Link key={t} className="capitalize" href={"/" + t}>
                    {t.replaceAll("-", " ")}
                  </Link>
                ))}
              </div>
            ))}
          </div>
          <p>
            © {new Date().getFullYear()} {brand}
          </p>
        </div>
      </footer>
      <Dialog.Root
        open={!!drawer}
        onOpenChange={(v) => {
          if (!v) open();
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="shade" />
          <Dialog.Content
            className="drawer"
            aria-describedby={undefined}
            onClick={(e) => {
              if ((e.target as Element).closest("a")) open();
            }}
          >
            <div className="between heading">
              <Dialog.Title className="capitalize">
                {quick?.name || drawer}
              </Dialog.Title>
              <Dialog.Close aria-label="Close">
                <X />
              </Dialog.Close>
            </div>
            {drawer === "menu" ? (
              <div className="mobile stack">
                {menu}
                <Link href="/account">My account</Link>
                <Link href="/wishlist">Wishlist</Link>
              </div>
            ) : drawer === "search" ? (
              <Finder site={site} />
            ) : drawer === "cart" ? (
              <Cart drawer />
            ) : quick ? (
              <>
                <Image
                  width={300}
                  height={300}
                  className="mx-auto"
                  src={quick.images[0]}
                  alt={quick.name}
                />
                <Buy p={quick} quick />
                <Link className="more mt-5" href={"/product/" + quick.slug}>
                  View details →
                </Link>
              </>
            ) : null}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </QueryClientProvider>
  );
}
