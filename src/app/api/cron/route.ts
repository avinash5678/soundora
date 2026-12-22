import { expire, flush } from "@/features/orders";
import { env, check, equal, fail } from "@/lib/server";
export async function GET(req: Request) {
  try {
    check(
      equal(
        req.headers.get("authorization") || "",
        "Bearer " + env("CRON_SECRET"),
      ),
      "Forbidden",
      403,
    );
    await expire();
    await flush();
    return Response.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
