import { Router } from "express";
import { z } from "zod";
import { authRequired, AuthedRequest, requirePermission } from "../middleware/auth";
import { Product } from "../models/Product";
import { InventoryMovement } from "../models/InventoryMovement";
import { logAudit } from "../utils/audit";

export const inventoryRouter = Router();
inventoryRouter.use(authRequired, requirePermission("products"));

inventoryRouter.get("/movements", async (req, res) => {
  const movements = await InventoryMovement.find()
    .populate("productId", "name sku")
    .populate("createdBy", "name email")
    .sort({ createdAt: -1 })
    .limit(500);
  res.json({ movements });
});

const stockInSchema = z.object({
  productId: z.string().min(10),
  warehouse: z.enum(["WH1", "WH2"]),
  quantity: z.number().int().min(1),
  note: z.string().max(200).optional(),
});

inventoryRouter.post("/stock-in", async (req: AuthedRequest, res) => {
  const parsed = stockInSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid input", issues: parsed.error.issues });

  const { productId, warehouse, quantity, note } = parsed.data;

  const inc = warehouse === "WH1" ? { "stocks.wh1": quantity } : { "stocks.wh2": quantity };
  const product = await Product.findByIdAndUpdate(productId, { $inc: inc }, { new: true });
  if (!product) return res.status(404).json({ message: "Product not found" });

  await InventoryMovement.create({
    type: "in",
    productId,
    quantity,
    toWarehouse: warehouse,
    note,
    createdBy: req.user!.id,
  });

  await logAudit(req, "inventory.stock_in", "Product", String(product._id), { warehouse, quantity, note });

  res.json({ product });
});

const stockOutSchema = z.object({
  productId: z.string().min(10),
  warehouse: z.enum(["WH1", "WH2"]),
  quantity: z.number().int().min(1),
  note: z.string().max(200).optional(),
});

inventoryRouter.post("/stock-out", async (req: AuthedRequest, res) => {
  const parsed = stockOutSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid input", issues: parsed.error.issues });

  const { productId, warehouse, quantity, note } = parsed.data;

  const product = await Product.findById(productId);
  if (!product) return res.status(404).json({ message: "Product not found" });

  const current = warehouse === "WH1" ? product.stocks.wh1 : product.stocks.wh2;
  if (current < quantity) return res.status(400).json({ message: "Insufficient stock" });

  const inc = warehouse === "WH1" ? { "stocks.wh1": -quantity } : { "stocks.wh2": -quantity };
  const updated = await Product.findByIdAndUpdate(productId, { $inc: inc }, { new: true });

  await InventoryMovement.create({
    type: "out",
    productId,
    quantity,
    fromWarehouse: warehouse,
    note,
    createdBy: req.user!.id,
  });

  await logAudit(req, "inventory.stock_out", "Product", String(productId), { warehouse, quantity, note });

  res.json({ product: updated });
});

const transferSchema = z.object({
  productId: z.string().min(10),
  fromWarehouse: z.enum(["WH1", "WH2"]),
  toWarehouse: z.enum(["WH1", "WH2"]),
  quantity: z.number().int().min(1),
  note: z.string().max(200).optional(),
});

inventoryRouter.post("/transfer", async (req: AuthedRequest, res) => {
  const parsed = transferSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid input", issues: parsed.error.issues });

  const { productId, fromWarehouse, toWarehouse, quantity, note } = parsed.data;
  if (fromWarehouse === toWarehouse) return res.status(400).json({ message: "Warehouses must be different" });

  const product = await Product.findById(productId);
  if (!product) return res.status(404).json({ message: "Product not found" });

  const fromCurrent = fromWarehouse === "WH1" ? product.stocks.wh1 : product.stocks.wh2;
  if (fromCurrent < quantity) return res.status(400).json({ message: "Insufficient stock" });

  const dec = fromWarehouse === "WH1" ? { "stocks.wh1": -quantity } : { "stocks.wh2": -quantity };
  const inc = toWarehouse === "WH1" ? { "stocks.wh1": quantity } : { "stocks.wh2": quantity };

  const updated = await Product.findByIdAndUpdate(productId, { $inc: { ...dec, ...inc } }, { new: true });

  await InventoryMovement.create({
    type: "transfer",
    productId,
    quantity,
    fromWarehouse,
    toWarehouse,
    note,
    createdBy: req.user!.id,
  });

  await logAudit(req, "inventory.transfer", "Product", String(productId), {
    fromWarehouse,
    toWarehouse,
    quantity,
    note,
  });

  res.json({ product: updated });
});
