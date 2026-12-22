import { z } from "zod";
import {
  capture,
  finishRefund,
  payment,
  verifySignature,
} from "@/features/orders";
import { check, env, fail } from "@/lib/server";
export async function POST(req: Request) {
  try {
    const body = await req.text(),
      id = req.headers.get("x-razorpay-event-id");
    check(
      id &&
        verifySignature(
          body,
          req.headers.get("x-razorpay-signature") || "",
          env("RAZORPAY_WEBHOOK_SECRET"),
        ),
      "Invalid signature",
      403,
    );
    const event = JSON.parse(body);
    if (event.event === "payment.captured")
      await capture(
        payment.parse(event.payload.payment.entity),
        "webhook:" + id,
      );
    if (["refund.processed", "refund.failed"].includes(event.event)) {
      const r = z
        .object({
          id: z.string(),
          receipt: z.uuid(),
          payment_id: z.string(),
          status: z.enum(["processed", "failed"]),
          amount: z.int(),
        })
        .parse(event.payload.refund.entity);
      await finishRefund(
        r.receipt,
        r.payment_id,
        r.id,
        r.status,
        r.amount,
        "webhook",
      );
    }
    return Response.json({ received: true });
  } catch (e) {
    return fail(e);
  }
}
