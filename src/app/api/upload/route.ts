import sharp from "sharp";
import { createHash } from "node:crypto";
import { check, env, fail, limit, origin, remote } from "@/lib/server";
import { requireUser } from "@/features/auth";
export async function POST(req: Request) {
  try {
    origin(req);
    const u = await requireUser();
    await limit("upload" + u.key, u.role === "Customer" ? 10 : 100);
    check(
      Number(req.headers.get("content-length")) <= 4000000,
      "Maximum file size 4 MB",
    );
    const file = (await req.formData()).get("file");
    check(
      file instanceof File &&
        file.size < 4000000 &&
        ["image/jpeg", "image/png", "image/webp"].includes(file.type),
      "Select a JPG, PNG or WebP image",
    );
    const img = sharp(await file.arrayBuffer(), { limitInputPixels: 24000000 });
    check(
      ["jpeg", "webp", "png"].includes((await img.metadata()).format || ""),
      "Unsupported format",
    );
    const bytes = await img
      .rotate()
      .resize({ width: 2000, withoutEnlargement: true })
      .webp()
      .toBuffer();
    const form = new FormData(),
      timestamp = Math.floor(Date.now() / 1000).toString();
    form.set("timestamp", timestamp);
    form.set("api_key", env("CLOUDINARY_API_KEY"));
    form.set(
      "signature",
      createHash("sha256")
        .update("timestamp=" + timestamp + env("CLOUDINARY_API_SECRET"))
        .digest("hex"),
    );
    form.set(
      "file",
      new Blob([new Uint8Array(bytes)], { type: "image/webp" }),
      "product.webp",
    );
    const result = await remote<{ secure_url: string }>(
      "https://api.cloudinary.com/v1_1/" +
        env("CLOUDINARY_CLOUD_NAME") +
        "/image/upload",
      { method: "POST", body: form },
    );
    return Response.json({ url: result.secure_url });
  } catch (e) {
    return fail(e);
  }
}
