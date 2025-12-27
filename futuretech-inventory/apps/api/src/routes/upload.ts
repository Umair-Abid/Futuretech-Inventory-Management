import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";

import { authRequired, requirePermission, AuthedRequest } from "../middleware/auth";

const router = Router();

const uploadsRoot = path.join(process.cwd(), "uploads");
const productDir = path.join(uploadsRoot, "products");

function ensureDirs() {
  if (!fs.existsSync(uploadsRoot)) fs.mkdirSync(uploadsRoot);
  if (!fs.existsSync(productDir)) fs.mkdirSync(productDir);
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    ensureDirs();
    cb(null, productDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const safeExt = [".png", ".jpg", ".jpeg", ".webp"].includes(ext) ? ext : ".png";
    const name = `${Date.now()}-${Math.random().toString(16).slice(2)}${safeExt}`;
    cb(null, name);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (_req, file, cb) => {
    const ok = ["image/png", "image/jpeg", "image/webp"].includes(file.mimetype);
    cb(ok ? null : new Error("Only PNG/JPG/WEBP allowed"), ok);
  },
});

// POST /upload/product-image
// Returns: { url: "/uploads/products/<file>" }
router.post(
  "/product-image",
  authRequired,
  requirePermission("products"),
  upload.single("file"),
  (req: AuthedRequest, res) => {
    if (!req.file) return res.status(400).json({ message: "No file" });
    const url = `/uploads/products/${req.file.filename}`;
    return res.json({ url });
  }
);

export const uploadRouter = router;
