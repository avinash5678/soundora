import { requireUser } from "@/features/auth";
import { enroll } from "@/features/admin";
import { origin, limit, fail } from "@/lib/server";
export async function POST(req: Request) {
  try {
    origin(req);
    const u = await requireUser();
    await limit("enroll" + u.key, 5);
    await enroll(u, await req.json());
    return Response.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
