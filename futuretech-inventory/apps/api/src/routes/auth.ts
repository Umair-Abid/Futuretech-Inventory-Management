import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { User } from "../models/User";
import { signJwt } from "../utils/jwt";
import { randomToken, sha256 } from "../utils/crypto";
import { sendMail } from "../utils/mailer";
import { ENV } from "../config/env";

export const authRouter = Router();

const signupSchema = z.object({
  name: z.string().min(2).max(60),
  email: z.string().email(),
  password: z.string().min(8).max(100),
});

authRouter.post("/signup", async (req, res) => {
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid input", issues: parsed.error.issues });

  const { name, email, password } = parsed.data;

  const exists = await User.findOne({ email });
  if (exists) return res.status(409).json({ message: "Email already in use" });

  const passwordHash = await bcrypt.hash(password, 12);

  await User.create({
    name,
    email,
    passwordHash,
    role: "staff",
    status: "pending",
    permissions: ["dashboard", "products", "pos", "reports", "profile"], // admin can restrict later
  });

  return res.status(201).json({
    message: "Signup successful. Your account is pending approval by admin.",
  });
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(100),
});

authRouter.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid input" });

  const { email, password } = parsed.data;

  const user = await User.findOne({ email });
  if (!user) return res.status(401).json({ message: "Invalid credentials" });

  if (user.status !== "active") {
    return res.status(403).json({ message: "Account not active. Please contact admin.", status: user.status });
  }

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ message: "Invalid credentials" });

  const token = signJwt({ sub: String(user._id), role: user.role, permissions: user.permissions });

  return res.json({
    token,
    user: { id: String(user._id), name: user.name, email: user.email, role: user.role, permissions: user.permissions },
  });
});

const forgotSchema = z.object({
  email: z.string().email(),
});

authRouter.post("/forgot-password", async (req, res) => {
  const parsed = forgotSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid input" });

  const { email } = parsed.data;

  const user = await User.findOne({ email });
  // do not reveal user existence
  if (!user) return res.json({ message: "If the email exists, a reset link has been sent." });

  const token = randomToken(32);
  const tokenHash = sha256(token);
  const expires = new Date(Date.now() + 1000 * 60 * 30); // 30 minutes

  user.resetPasswordTokenHash = tokenHash;
  user.resetPasswordExpiresAt = expires;
  await user.save();

  const resetLink = `${ENV.APP_URL}/reset-password?email=${encodeURIComponent(email)}&token=${token}`;

  await sendMail({
    to: email,
    subject: "Reset your FutureTech Inventory password",
    html: `
      <p>We received a request to reset your password.</p>
      <p><a href="${resetLink}">Click here to reset</a> (valid for 30 minutes)</p>
      <p>If you didn't request this, you can ignore this email.</p>
    `,
  });

  return res.json({ message: "If the email exists, a reset link has been sent." });
});

const resetSchema = z.object({
  email: z.string().email(),
  token: z.string().min(10),
  newPassword: z.string().min(8).max(100),
});

authRouter.post("/reset-password", async (req, res) => {
  const parsed = resetSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid input" });

  const { email, token, newPassword } = parsed.data;

  const user = await User.findOne({ email });
  if (!user) return res.status(400).json({ message: "Invalid token" });

  if (!user.resetPasswordTokenHash || !user.resetPasswordExpiresAt) return res.status(400).json({ message: "Invalid token" });

  const tokenHash = sha256(token);
  const notExpired = user.resetPasswordExpiresAt.getTime() > Date.now();
  if (user.resetPasswordTokenHash !== tokenHash || !notExpired) {
    return res.status(400).json({ message: "Invalid or expired token" });
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  user.resetPasswordTokenHash = undefined;
  user.resetPasswordExpiresAt = undefined;
  await user.save();

  return res.json({ message: "Password reset successful. You can login now." });
});
