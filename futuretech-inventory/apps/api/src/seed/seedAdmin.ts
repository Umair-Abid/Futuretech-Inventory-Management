import bcrypt from "bcryptjs";
import { ENV } from "../config/env";
import { User } from "../models/User";

export async function seedAdminIfNeeded() {
  if (!ENV.SEED_ADMIN_EMAIL || !ENV.SEED_ADMIN_PASSWORD) return;

  const existing = await User.findOne({ email: ENV.SEED_ADMIN_EMAIL });
  if (existing) return;

  const passwordHash = await bcrypt.hash(ENV.SEED_ADMIN_PASSWORD, 12);

  await User.create({
    name: "FutureTech Admin",
    email: ENV.SEED_ADMIN_EMAIL,
    passwordHash,
    role: "admin",
    status: "active",
    permissions: ["dashboard", "products", "pos", "reports", "profile", "users"],
  });

  // eslint-disable-next-line no-console
  console.log("[seed] admin user created:", ENV.SEED_ADMIN_EMAIL);
}
