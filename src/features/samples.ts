import { product, brand, pages, type Site } from "../lib/contracts";
const names = [
  "Wireless Headphones",
  "True Wireless Earbuds",
  "Bluetooth Speakers",
  "Gaming Headsets",
  "Neckbands",
  "Soundbars",
  "Wired Headphones",
  "Party Speakers",
  "Microphones",
  "Charging Cables",
  "Audio Accessories",
  "Smart Wearables",
];
const models = [
  "Aero Max",
  "Pulse Buds",
  "Boom Go",
  "Strike X",
  "Flex Band",
  "Cinema Arc",
  "Studio One",
  "Stage 360",
  "Voice Cast",
  "Volt C",
  "Shell Case",
  "Tempo Fit",
];
const copy = [
  "Adaptive noise cancellation and up to 60 hours of playtime",
  "Pocket-sized sound with dual microphones for clear calls",
  "Room-filling bass in a splash-resistant portable speaker",
  "Positional audio and a flexible boom mic for team play",
  "A flexible neckband and magnetic earbuds for your commute",
  "A dedicated subwoofer brings movie nights to life",
  "Closed-back ear cups for focused studio sessions",
  "Light up the room with dual drivers and reactive lighting",
  "A desktop microphone for podcasts and video calls",
  "A braided USB-C cable for charging on the go",
  "A zippered shell to keep your headphones protected",
  "Daily activity tracking with a full-color display",
];
const colors = [
  "Black",
  "White",
  "Navy",
  "Black",
  "Navy",
  "Black",
  "Silver",
  "Orange",
  "Black",
  "Orange",
  "Black",
  "Black",
];
const alt = [
  "Sand",
  "Black",
  "Orange",
  "White",
  "Silver",
  "Grey",
  "Black",
  "Blue",
  "Silver",
  "Black",
  "Grey",
  "White",
];
const hex: Record<string, string> = {
  Black: "#222222",
  White: "#ffffff",
  Navy: "#263753",
  Orange: "#ff5c00",
  Grey: "#888888",
  Silver: "#cccccc",
  Sand: "#d4c4a8",
  Blue: "#315bff",
};
const categories = names.map((name, i) => ({
  name,
  slug: name.toLowerCase().replaceAll(" ", "-"),
  image: "/audio/" + i + "-1.webp",
  description: copy[i] + ".",
  visible: true,
}));
export const samples = Array.from({ length: 48 }, (_, i) => {
  const n = i % 12,
    t = Math.floor(i / 12),
    category = categories[n].slug,
    name = models[n] + ["", " Lite", " Pro", " S"][t],
    price =
      ([7999, 2499, 3499, 4299, 1299, 10999, 1999, 14999, 3999, 499, 899, 2999][
        n
      ] +
        [0, -200, 600, 300][t]) *
      100;
  const wireless = ![6, 8, 9, 10].includes(n);
  const images = [categories[n].image, "/audio/" + n + "-2.webp"];
  const specs = {
    Connectivity: wireless
      ? "Bluetooth"
      : n === 6
        ? "3.5 mm"
        : n === 10
          ? "None"
          : "USB-C",
    Bluetooth: wireless ? (t ? "5.4" : "5.3") : "None",
    Battery:
      wireless && n !== 5
        ? [60, 32, 16, 36, 24, 0, 0, 12, 0, 0, 0, 120][n] + " hours"
        : "None",
    ANC: [0, 1, 4].includes(n) ? "Yes" : "No",
    Resistance: [1, 2, 4, 11].includes(n) ? "IPX5" : "None",
    Includes: wireless
      ? "Device, charging cable, quick guide"
      : "Product, quick guide",
  };
  return product.parse({
    slug: name.toLowerCase().replaceAll(" ", "-"),
    name,
    sku: "SD-" + (1000 + i),
    brand,
    category,
    description:
      copy[n] +
      ". " +
      (wireless
        ? "Pair with your phone or laptop over Bluetooth " +
          specs.Bluetooth +
          " for cable-free listening."
        : "Built with a durable finish for everyday use."),
    short: copy[n],
    images,
    price,
    mrp: price + Math.ceil(price / 250000) * 100000,
    variants: [colors[n], alt[n]].map((color, j) => ({
      color,
      image: images[j],
      hex: hex[color],
      stock: i === 47 ? 0 : 8 + i + j,
    })),
    specs,
    features: [
      specs.Connectivity,
      specs.Battery,
      specs.Resistance,
      specs.ANC === "Yes" ? "Active noise cancellation" : "None",
    ].filter((s) => s !== "None"),
    rating: 4.9 - (i % 6) / 10,
    reviews: 211 - i * 3,
    sold: 600 - i * 9,
    warranty: "1 year",
    tags: [
      i < 8
        ? "Best Seller"
        : i < 20
          ? "New Arrival"
          : i < 32
            ? "Limited Offer"
            : "Trending",
    ],
    featured: i < 4 || i % 5 === 0,
    status: "active",
  });
});
export const sampleSite: Site = {
  categories,
  settings: {
    announcement: "Free shipping on orders above ₹999",
    maintenance: false,
    pages,
  },
  banners: [
    "Silence the noise.\nFeel the music.",
    "Small size.\nBig sound.",
    "Turn it up.\nTake it out.",
  ].map((headline, i) => ({
    headline,
    slug: samples[i].slug,
    image: i ? samples[i].images[0] : "/audio/hero.webp",
    copy: samples[i].short,
    position: i,
    visible: true,
  })),
};
