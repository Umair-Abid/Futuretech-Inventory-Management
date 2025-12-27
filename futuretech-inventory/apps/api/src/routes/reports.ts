import { Router } from "express";
import { z } from "zod";
import { authRequired, requirePermission } from "../middleware/auth";
import { Sale } from "../models/Sale";
import { InventoryMovement } from "../models/InventoryMovement";

export const reportsRouter = Router();
reportsRouter.use(authRequired, requirePermission("reports"));

const rangeSchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
});

function parseDate(s?: string, fallback?: Date) {
  if (!s) return fallback;
  const d = new Date(s);
  return isNaN(d.getTime()) ? fallback : d;
}

function escapeCsv(v: any) {
  const s = String(v ?? "");
  if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

reportsRouter.get("/sales", async (req, res) => {
  const parsed = rangeSchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ message: "Invalid query" });

  const from = parseDate(parsed.data.from, new Date(Date.now() - 1000 * 60 * 60 * 24 * 30));
  const to = parseDate(parsed.data.to, new Date());

  const sales = await Sale.find({ createdAt: { $gte: from, $lte: to } }).sort({ createdAt: -1 });

  const totals = sales.reduce(
    (acc, s) => {
      acc.count += 1;
      acc.revenue += s.total;
      acc.subTotal += s.subTotal;
      acc.discount += s.discount;
      acc.tax += s.tax;
      return acc;
    },
    { count: 0, revenue: 0, subTotal: 0, discount: 0, tax: 0 }
  );

  res.json({ from, to, totals, sales });
});

reportsRouter.get("/sales.csv", async (req, res) => {
  const parsed = rangeSchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ message: "Invalid query" });

  const from = parseDate(parsed.data.from, new Date(Date.now() - 1000 * 60 * 60 * 24 * 30));
  const to = parseDate(parsed.data.to, new Date());
  const sales = await Sale.find({ createdAt: { $gte: from, $lte: to } }).sort({ createdAt: -1 }).limit(5000);

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", "attachment; filename=sales.csv");

  const header = ["billNo", "createdAt", "customerName", "paymentMethod", "subTotal", "discount", "tax", "total", "itemsCount"].join(",");
  const lines = sales.map((s) =>
    [
      s.billNo,
      s.createdAt?.toISOString?.() ?? "",
      s.customerName ?? "",
      s.paymentMethod,
      s.subTotal,
      s.discount,
      s.tax,
      s.total,
      (s.items?.length ?? 0) as any,
    ]
      .map(escapeCsv)
      .join(",")
  );

  res.send([header, ...lines].join("\n"));
});

reportsRouter.get("/inventory", async (req, res) => {
  const parsed = rangeSchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ message: "Invalid query" });

  const from = parseDate(parsed.data.from, new Date(Date.now() - 1000 * 60 * 60 * 24 * 30));
  const to = parseDate(parsed.data.to, new Date());

  const movements = await InventoryMovement.find({ createdAt: { $gte: from, $lte: to } })
    .populate("productId", "sku name")
    .sort({ createdAt: -1 })
    .limit(1000);

  const summary = { in: 0, out: 0, transfer: 0 };
  for (const m of movements) summary[m.type as "in" | "out" | "transfer"] += m.quantity;

  res.json({ from, to, summary, movements });
});

reportsRouter.get("/inventory.csv", async (req, res) => {
  const parsed = rangeSchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ message: "Invalid query" });

  const from = parseDate(parsed.data.from, new Date(Date.now() - 1000 * 60 * 60 * 24 * 30));
  const to = parseDate(parsed.data.to, new Date());

  const movements = await InventoryMovement.find({ createdAt: { $gte: from, $lte: to } })
    .populate("productId", "sku name")
    .sort({ createdAt: -1 })
    .limit(10000);

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", "attachment; filename=inventory-movements.csv");

  const header = ["createdAt", "type", "sku", "productName", "quantity", "fromWarehouse", "toWarehouse", "note"].join(",");
  const lines = movements.map((m: any) =>
    [
      m.createdAt?.toISOString?.() ?? "",
      m.type,
      m.productId?.sku ?? "",
      m.productId?.name ?? "",
      m.quantity,
      m.fromWarehouse ?? "",
      m.toWarehouse ?? "",
      m.note ?? "",
    ]
      .map(escapeCsv)
      .join(",")
  );

  res.send([header, ...lines].join("\n"));
});

