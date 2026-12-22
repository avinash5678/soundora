import { requireUser } from "@/features/auth";
import { manage } from "@/features/admin";
import { origin, limit, fail } from "@/lib/server";
export async function POST(req: Request) {
  try {
    origin(req);
    const u = await requireUser(true);
    await limit("staff" + u.key, 120, 60);
    await manage(u, await req.json());
    return Response.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
