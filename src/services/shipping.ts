import { env, remote, check } from "../lib/server";
export async function delivery(pin: string) {
  let days = 5;
  if (process.env.SHIPROCKET_EMAIL) {
    const root = "https://apiv2.shiprocket.in/v1/external/";
    const { token } = await remote<{ token: string }>(root + "auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: env("SHIPROCKET_EMAIL"),
        password: env("SHIPROCKET_PASSWORD"),
      }),
    });
    const r = await remote<{
      data?: {
        available_courier_companies: { estimated_delivery_days: string }[];
      };
    }>(
      root +
        "courier/serviceability/?pickup_postcode=" +
        env("SHIPROCKET_PICKUP_PIN") +
        "&delivery_postcode=" +
        pin +
        "&weight=1&cod=1",
      { headers: { Authorization: "Bearer " + token } },
    );
    const couriers = r.data?.available_courier_companies;
    check(couriers?.length, "Delivery unavailable for this PIN");
    days = Number(couriers[0].estimated_delivery_days) || 5;
  } else if (process.env.SERVICEABLE_PINS)
    check(
      process.env.SERVICEABLE_PINS.split(",").includes(pin),
      "Delivery unavailable for this PIN",
    );
  else
    return {
      eta: new Date(Date.now() + days * 86400000),
      message: "Demo store · Shipping is currently unavailable.",
    };
  const eta = new Date(Date.now() + days * 86400000);
  return {
    eta,
    message:
      (process.env.MONGODB_URI
        ? "Estimated delivery by "
        : "Sample estimate · ") +
      eta.toLocaleDateString("en-IN", { dateStyle: "medium" }),
  };
}
