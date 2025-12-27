import { Router } from "express";
import { z } from "zod";
import { authRequired, AuthedRequest } from "../middleware/auth";
import { User } from "../models/User";

export const meRouter = Router();

meRouter.get("/", authRequired, async (req: AuthedRequest, res) => {
  const user = await User.findById(req.user!.id).select("name email role status permissions createdAt");
  return res.json({ user });
});

const updateSchema = z.object({
  name: z.string().min(2).max(60).optional(),
});

meRouter.patch("/", authRequired, async (req: AuthedRequest, res) => {
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid input" });

  const updated = await User.findByIdAndUpdate(req.user!.id, { $set: parsed.data }, { new: true }).select(
    "name email role status permissions createdAt"
  );
  return res.json({ user: updated });
});
