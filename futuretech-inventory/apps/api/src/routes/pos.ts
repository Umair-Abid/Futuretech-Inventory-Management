import { Router } from "express";
import { z } from "zod";
import { authRequired, AuthedRequest, requirePermission } from "../middleware/auth";
import { Product } from "../models/Product";
import { Sale } from "../models/Sale";
import { InventoryMovement } from "../models/InventoryMovement";
import { logAudit } from "../utils/audit";

export const posRouter = Router();
posRouter.use(authRequired, requirePermission("pos"));

const checkoutSchema = z.object({
  customerName: z.string().max(80).optional(),
  paymentMethod: z.enum(["cash", "card", "bank", "mixed"]).default("cash"),
  discount: z.number().min(0).default(0),
  tax: z.number().min(0).default(0),
  items: z
    .array(
      z.object({
        productId: z.string().min(10),
        quantity: z.number().int().min(1),
        warehouse: z.enum(["WH1", "WH2"]),
      })
    )
    .min(1),
});

function billNo() {
  const t = Date.now().toString(36).toUpperCase();
  const r = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `FT-${t}-${r}`;
}

posRouter.post("/checkout", async (req: AuthedRequest, res) => {
  const parsed = checkoutSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid input", issues: parsed.error.issues });

  const { items, discount, tax, paymentMethod, customerName } = parsed.data;

  // Fetch all products
  const products = await Product.find({ _id: { $in: items.map((i) => i.productId) }, isActive: true });
  const map = new Map(products.map((p) => [String(p._id), p]));

  // Validate stock and compute totals
  let subTotal = 0;
  const saleItems: any[] = [];

  for (const i of items) {
    const p = map.get(i.productId);
    if (!p) return res.status(400).json({ message: "Product not found", productId: i.productId });

    const current = i.warehouse === "WH1" ? p.stocks.wh1 : p.stocks.wh2;
    if (current < i.quantity)
      return res.status(400).json({ message: "Insufficient stock", sku: p.sku, warehouse: i.warehouse });

    const lineTotal = p.unitPrice * i.quantity;
    subTotal += lineTotal;

    saleItems.push({
      productId: p._id,
      nameSnapshot: p.name,
      skuSnapshot: p.sku,
      unitPrice: p.unitPrice,
      quantity: i.quantity,
      warehouse: i.warehouse,
      lineTotal,
    });
  }

  const total = Math.max(0, subTotal - discount + tax);

  // Apply stock updates
  for (const i of items) {
    const p = map.get(i.productId)!;
    const inc = i.warehouse === "WH1" ? { "stocks.wh1": -i.quantity } : { "stocks.wh2": -i.quantity };
    await Product.findByIdAndUpdate(p._id, { $inc: inc });
    await InventoryMovement.create({
      type: "out",
      productId: p._id,
      quantity: i.quantity,
      fromWarehouse: i.warehouse,
      note: "POS sale",
      createdBy: req.user!.id,
    });
  }

  const sale = await Sale.create({
    billNo: billNo(),
    items: saleItems,
    subTotal,
    discount,
    tax,
    total,
    paymentMethod,
    customerName,
    createdBy: req.user!.id,
  });

  await logAudit(req, "pos.checkout", "Sale", String(sale._id), {
    billNo: sale.billNo,
    total: sale.total,
    items: sale.items.map((i: any) => ({ sku: i.skuSnapshot, qty: i.quantity, wh: i.warehouse })),
  });

  res.status(201).json({ sale });
});

posRouter.get("/sales", async (req, res) => {
  const sales = await Sale.find().sort({ createdAt: -1 }).limit(200);
  res.json({ sales });
});
