import { googleFlow } from "@/features/auth";
import { fail } from "@/lib/server";
export async function GET(req: Request) {
  try {
    return await googleFlow(req, new URL(req.url).pathname.endsWith("/start"));
  } catch (e) {
    return fail(e);
  }
}
