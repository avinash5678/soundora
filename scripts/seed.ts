import {
  db,
  Products,
  Categories,
  Banners,
  SiteSettings,
  Coupons,
  Brands,
} from "../src/models";
import { samples, sampleSite } from "../src/features/samples";
async function run() {
  const m = await db();
  if (
    !m.connection.name.endsWith("_sample") ||
    process.env.ALLOW_SAMPLE_SEED !== "yes"
  )
    throw Error("Only an explicitly enabled _sample database can be seeded");
  for (const p of samples)
    await Products.updateOne(
      { slug: p.slug },
      { $setOnInsert: p },
      { upsert: true },
    );
  for (const c of sampleSite.categories)
    await Categories.updateOne(
      { slug: c.slug },
      { $setOnInsert: c },
      { upsert: true },
    );
  for (const b of sampleSite.banners)
    await Banners.updateOne(
      { slug: b.slug },
      { $setOnInsert: b },
      { upsert: true },
    );
  await SiteSettings.updateOne(
    { key: "main" },
    { $setOnInsert: sampleSite.settings },
    { upsert: true },
  );
  await Brands.updateOne(
    { name: samples[0].brand },
    { $setOnInsert: { name: samples[0].brand } },
    { upsert: true },
  );
  await Coupons.updateOne(
    { code: "LISTEN10" },
    {
      $setOnInsert: {
        percent: true,
        value: 10,
        minimum: 100000,
        maximum: 100000,
        limit: 100,
        expires: new Date(Date.now() + 86400000 * 30).toISOString(),
      },
    },
    { upsert: true },
  );
  await m.disconnect();
}
run().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
