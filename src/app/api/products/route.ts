import { catalog } from "@/features/catalog";
import { fail, ip, limit } from "@/lib/server";
export async function GET(req: Request) {
  try {
    if (process.env.MONGODB_URI) await limit("products" + ip(req), 200, 60);
    const f = Object.fromEntries(new URL(req.url).searchParams);
    return Response.json(await catalog(f, f.ids ? 120 : 6));
  } catch (e) {
    return fail(e);
  }
}
