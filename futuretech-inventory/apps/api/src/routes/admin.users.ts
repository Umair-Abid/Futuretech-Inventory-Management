import { Router } from "express";
import { z } from "zod";
import { authRequired, requireRole } from "../middleware/auth";
import { User } from "../models/User";
import { logAudit } from "../utils/audit";

export const adminUsersRouter = Router();

adminUsersRouter.use(authRequired, requireRole("admin"));

adminUsersRouter.get("/", async (req, res) => {
  const users = await User.find().select("name email role status permissions createdAt").sort({ createdAt: -1 });
  res.json({ users });
});

const approveSchema = z.object({
  status: z.enum(["active", "disabled", "pending"]),
});

adminUsersRouter.patch("/:id/status", async (req, res) => {
  const parsed = approveSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid input" });

  const target = await User.findById(req.params.id).select("role");
  if (!target) return res.status(404).json({ message: "User not found" });
  // Safety rules:
  // - Admin cannot disable/remove himself
  // - No one can disable/remove an admin account
  if (target.role === "admin") {
    return res.status(403).json({ message: "Admin account cannot be disabled/changed" });
  }

  const user = await User.findByIdAndUpdate(req.params.id, { $set: { status: parsed.data.status } }, { new: true }).select(
    "name email role status permissions createdAt"
  );
  if (!user) return res.status(404).json({ message: "User not found" });
  await logAudit(req as any, "admin.user.status", "User", String(user._id), { status: user.status, email: user.email });
  res.json({ user });
});

const permsSchema = z.object({
  permissions: z.array(z.string().min(2)).max(50),
  role: z.enum(["admin", "staff"]).optional(),
});

adminUsersRouter.patch("/:id/permissions", async (req, res) => {
  const parsed = permsSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid input" });

  const target = await User.findById(req.params.id).select("role");
  if (!target) return res.status(404).json({ message: "User not found" });
  // No one can change admin account permissions/role
  if (target.role === "admin") {
    return res.status(403).json({ message: "Admin account cannot be modified" });
  }

  const user = await User.findByIdAndUpdate(
    req.params.id,
    { $set: { permissions: parsed.data.permissions, ...(parsed.data.role ? { role: parsed.data.role } : {}) } },
    { new: true }
  ).select("name email role status permissions createdAt");

  if (!user) return res.status(404).json({ message: "User not found" });
  await logAudit(req as any, "admin.user.permissions", "User", String(user._id), { role: user.role, permissions: user.permissions });
  res.json({ user });
});
