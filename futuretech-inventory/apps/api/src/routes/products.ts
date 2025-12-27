import { Router } from "express";
import { z } from "zod";
import { authRequired, AuthedRequest, requirePermission } from "../middleware/auth";
import { Product } from "../models/Product";
import { logAudit } from "../utils/audit";

export const productsRouter = Router();

productsRouter.use(authRequired, requirePermission("products"));

productsRouter.get("/", async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const filter: any = { isActive: true };
  if (q) filter.$or = [{ name: new RegExp(q, "i") }, { sku: new RegExp(q, "i") }];

  const products = await Product.find(filter).sort({ createdAt: -1 });
  res.json({ products });
});

productsRouter.get("/low", async (req, res) => {
  const products = await Product.find({ isActive: true }).lean();
  const low = products.filter((p) => (p.stocks?.wh1 ?? 0) + (p.stocks?.wh2 ?? 0) <= (p.lowStockThreshold ?? 0));
  res.json({ products: low });
});

productsRouter.get("/out", async (req, res) => {
  const products = await Product.find({ isActive: true }).lean();
  const out = products.filter((p) => (p.stocks?.wh1 ?? 0) + (p.stocks?.wh2 ?? 0) === 0);
  res.json({ products: out });
});

productsRouter.get("/:id", async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ message: "Not found" });
  res.json({ product });
});

const createSchema = z.object({
  sku: z.string().min(2).max(40),
  name: z.string().min(2).max(120),
  imageUrl: z.string().url().optional().or(z.literal("")),
  unitPrice: z.number().min(0),
  lowStockThreshold: z.number().min(0).optional(),
  initialWarehouse: z.enum(["WH1", "WH2"]).optional(),
  initialQty: z.number().min(0).optional(),
});

productsRouter.post("/", async (req: AuthedRequest, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid input", issues: parsed.error.issues });

  const { initialWarehouse, initialQty, ...data } = parsed.data;

  const exists = await Product.findOne({ sku: data.sku });
  if (exists) return res.status(409).json({ message: "SKU already exists" });

  const stocks = { wh1: 0, wh2: 0 };
  if (initialWarehouse && typeof initialQty === "number") {
    if (initialWarehouse === "WH1") stocks.wh1 = initialQty;
    if (initialWarehouse === "WH2") stocks.wh2 = initialQty;
  }

  const product = await Product.create({
    ...data,
    imageUrl: data.imageUrl || undefined,
    stocks,
  });

  await logAudit(req, "products.create", "Product", String(product._id), { sku: product.sku, name: product.name });

  res.status(201).json({ product });
});

const updateSchema = z.object({
  sku: z.string().min(2).max(40).optional(),
  name: z.string().min(2).max(120).optional(),
  imageUrl: z.string().url().optional().or(z.literal("")),
  unitPrice: z.number().min(0).optional(),
  lowStockThreshold: z.number().min(0).optional(),
  isActive: z.boolean().optional(),
});

productsRouter.patch("/:id", async (req: AuthedRequest, res) => {
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid input" });

  const update: any = { ...parsed.data };
  if ("imageUrl" in update && update.imageUrl === "") update.imageUrl = undefined;

  const product = await Product.findByIdAndUpdate(req.params.id, { $set: update }, { new: true });
  if (!product) return res.status(404).json({ message: "Not found" });
  await logAudit(req, "products.update", "Product", String(product._id), { update });
  res.json({ product });
});

productsRouter.delete("/:id", async (req: AuthedRequest, res) => {
  const product = await Product.findByIdAndUpdate(req.params.id, { $set: { isActive: false } }, { new: true });
  if (!product) return res.status(404).json({ message: "Not found" });
  await logAudit(req, "products.deactivate", "Product", String(product._id), { sku: product.sku });
  res.json({ message: "Deleted" });
});
