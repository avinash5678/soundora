import { db, Users, Sessions, Logs } from "../src/models";
import { env, sign } from "../src/lib/server";
import { TOTP, Secret } from "otpauth";
import { z } from "zod";
import { createInterface } from "node:readline/promises";
async function main() {
  if (!process.stdin.isTTY) throw Error("Interactive terminal required");
  const email = z.email().parse(process.argv[2]).toLowerCase(),
    key = sign(email, env("AUTH_SECRET"));
  const m = await db(),
    user = await Users.findOne({ key, email, suspended: false });
  if (!user) throw Error("Sign in with this email first");
  if (await Users.exists({ role: "Super Admin" }))
    throw Error("Use the existing super admin for role changes");
  const totp = new TOTP({
    issuer: "Soundora",
    label: email,
    secret: new Secret({ size: 20 }),
  });
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  console.log(
    "Enter this private setup key into your authenticator in a private terminal. Clear the terminal afterward.",
    totp.secret.base32,
  );
  const answer = await rl.question("Enter authenticator code to confirm: ");
  rl.close();
  if (totp.validate({ token: answer }) !== 0) throw Error("Invalid code");
  await m.connection.transaction(async (session) => {
    await Users.updateOne(
      { key },
      { $set: { totp: totp.secret.base32, role: "Super Admin" } },
      { session },
    );
    await Sessions.deleteMany({ user: key }, { session });
    await Logs.create([{ user: key, action: "bootstrap", target: key }], {
      session,
    });
  });
  await m.disconnect();
}
main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
