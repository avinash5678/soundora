import { requireUser } from "@/features/auth";
import { invoice } from "@/features/orders";
import { Orders } from "@/models";
import { check, fail } from "@/lib/server";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const u = await requireUser(),
      { id } = await params,
      o = await Orders.findOne({
        id,
        ...(u.role === "Customer" ? { user: u.key } : {}),
      });
    check(
      o && o.status !== "Pending Payment" && (o.paid || o.method === "COD"),
      "Invoice unavailable",
      404,
    );
    return new Response(Buffer.from(await invoice(o)), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="' + o.id + '.pdf"',
        "Cache-Control": "private,no-store",
      },
    });
  } catch (e) {
    return fail(e);
  }
}
