import { Router } from "express";
import { z } from "zod";
import { authRequired, AuthedRequest, requirePermission } from "../middleware/auth";
import { Invoice } from "../models/Invoice";
import { Product } from "../models/Product";
import { InventoryMovement } from "../models/InventoryMovement";
import { logAudit } from "../utils/audit";

export const invoicesRouter = Router();
invoicesRouter.use(authRequired, requirePermission("invoices"));

const KindEnum = z.enum(["sale_invoice", "stock_in", "damaged", "retail", "wholesale", "stock_transfer"]);
const StatusEnum = z.enum(["draft", "pending", "approved"]);
const WarehouseEnum = z.enum(["WH1", "WH2"]);

const createSchema = z.object({
  transactionDate: z.coerce.date(),
  warehouseFrom: WarehouseEnum,
  warehouseTo: WarehouseEnum.optional(),
  kind: KindEnum,
  status: StatusEnum.default("draft"),
  comments: z.string().max(500).optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(10),
        quantity: z.number().int().min(0),
      })
    )
    .min(1),
});

function invoiceNo() {
  const t = Date.now().toString(36).toUpperCase();
  const r = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `INV-${t}-${r}`;
}

function affectsStock(kind: z.infer<typeof KindEnum>) {
  if (kind === "stock_in") return "in";
  if (kind === "stock_transfer") return "transfer";
  return "out"; // sale_invoice, retail, wholesale, damaged
}

async function applyApproval(req: AuthedRequest, invoiceId: string) {
  const invoice = await Invoice.findById(invoiceId);
  if (!invoice) throw Object.assign(new Error("Invoice not found"), { statusCode: 404 });
  if (invoice.status === "approved") return invoice;

  const kind = invoice.kind as z.infer<typeof KindEnum>;
  const direction = affectsStock(kind);

  // Load products
  const items = invoice.items.filter((i: any) => (i.quantity ?? 0) > 0);
  if (items.length === 0) throw Object.assign(new Error("No items with quantity > 0"), { statusCode: 400 });

  const products = await Product.find({ _id: { $in: items.map((i: any) => i.productId) }, isActive: true });
  const map = new Map(products.map((p) => [String(p._id), p]));

  // Validate
  for (const i of items as any[]) {
    const p = map.get(String(i.productId));
    if (!p) throw Object.assign(new Error("Product not found"), { statusCode: 400 });

    if (direction === "out") {
      const current = invoice.warehouseFrom === "WH1" ? p.stocks.wh1 : p.stocks.wh2;
      if (current < i.quantity)
        throw Object.assign(new Error(`Insufficient stock for ${p.sku} in ${invoice.warehouseFrom}`), { statusCode: 400 });
    }

    if (direction === "transfer") {
      if (!invoice.warehouseTo) throw Object.assign(new Error("warehouseTo is required for stock transfer"), { statusCode: 400 });
      if (invoice.warehouseTo === invoice.warehouseFrom)
        throw Object.assign(new Error("Warehouses must be different"), { statusCode: 400 });
      const current = invoice.warehouseFrom === "WH1" ? p.stocks.wh1 : p.stocks.wh2;
      if (current < i.quantity)
        throw Object.assign(new Error(`Insufficient stock for ${p.sku} in ${invoice.warehouseFrom}`), { statusCode: 400 });
    }
  }

  // Apply updates + movements
  for (const i of items as any[]) {
    const p = map.get(String(i.productId))!;
    const qty = i.quantity;

    if (direction === "in") {
      const inc = invoice.warehouseFrom === "WH1" ? { "stocks.wh1": qty } : { "stocks.wh2": qty };
      await Product.findByIdAndUpdate(p._id, { $inc: inc });
      await InventoryMovement.create({
        type: "in",
        productId: p._id,
        quantity: qty,
        toWarehouse: invoice.warehouseFrom,
        note: `${invoice.kind} | ${invoice.invoiceNo}`,
        createdBy: req.user!.id,
      });
    } else if (direction === "out") {
      const inc = invoice.warehouseFrom === "WH1" ? { "stocks.wh1": -qty } : { "stocks.wh2": -qty };
      await Product.findByIdAndUpdate(p._id, { $inc: inc });
      await InventoryMovement.create({
        type: "out",
        productId: p._id,
        quantity: qty,
        fromWarehouse: invoice.warehouseFrom,
        note: `${invoice.kind} | ${invoice.invoiceNo}`,
        createdBy: req.user!.id,
      });
    } else {
      const toWh = invoice.warehouseTo!;
      const dec = invoice.warehouseFrom === "WH1" ? { "stocks.wh1": -qty } : { "stocks.wh2": -qty };
      const inc = toWh === "WH1" ? { "stocks.wh1": qty } : { "stocks.wh2": qty };
      await Product.findByIdAndUpdate(p._id, { $inc: { ...dec, ...inc } });
      await InventoryMovement.create({
        type: "transfer",
        productId: p._id,
        quantity: qty,
        fromWarehouse: invoice.warehouseFrom,
        toWarehouse: toWh,
        note: `${invoice.kind} | ${invoice.invoiceNo}`,
        createdBy: req.user!.id,
      });
    }
  }

  invoice.status = "approved";
  invoice.approvedBy = req.user!.id as any;
  invoice.approvedAt = new Date();
  await invoice.save();

  await logAudit(req, "invoice.approved", "Invoice", String(invoice._id), {
    invoiceNo: invoice.invoiceNo,
    kind: invoice.kind,
    warehouseFrom: invoice.warehouseFrom,
    warehouseTo: invoice.warehouseTo,
    items: invoice.items.map((x: any) => ({ sku: x.skuSnapshot, qty: x.quantity })),
  });

  return invoice;
}

invoicesRouter.get("/", async (req, res) => {
  const status = req.query.status as string | undefined;
  const kind = req.query.kind as string | undefined;

  const q: any = {};
  if (status) q.status = status;
  if (kind) q.kind = kind;

  const invoices = await Invoice.find(q)
    .populate("createdBy", "name email")
    .populate("approvedBy", "name email")
    .sort({ createdAt: -1 })
    .limit(300);
  res.json({ invoices });
});

invoicesRouter.get("/:id", async (req, res) => {
  const invoice = await Invoice.findById(req.params.id)
    .populate("createdBy", "name email")
    .populate("approvedBy", "name email");
  if (!invoice) return res.status(404).json({ message: "Not found" });
  res.json({ invoice });
});

invoicesRouter.post("/", async (req: AuthedRequest, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid input", issues: parsed.error.issues });

  const { transactionDate, warehouseFrom, warehouseTo, kind, status, comments } = parsed.data;
  const rawItems = parsed.data.items.filter((i) => i.quantity > 0);
  if (rawItems.length === 0) return res.status(400).json({ message: "Add at least 1 item with quantity > 0" });

  if (kind === "stock_transfer") {
    if (!warehouseTo) return res.status(400).json({ message: "warehouseTo is required for stock transfer" });
    if (warehouseTo === warehouseFrom) return res.status(400).json({ message: "Warehouses must be different" });
  }

  const products = await Product.find({ _id: { $in: rawItems.map((i) => i.productId) } });
  const map = new Map(products.map((p) => [String(p._id), p]));

  const items = rawItems.map((i) => {
    const p = map.get(i.productId);
    if (!p) throw new Error("Product not found");
    return {
      productId: p._id,
      skuSnapshot: p.sku,
      nameSnapshot: p.name,
      quantity: i.quantity,
    };
  });

  const invoice = await Invoice.create({
    invoiceNo: invoiceNo(),
    transactionDate,
    warehouseFrom,
    warehouseTo,
    kind,
    status,
    comments,
    items,
    createdBy: req.user!.id,
  });

  await logAudit(req, "invoice.created", "Invoice", String(invoice._id), {
    invoiceNo: invoice.invoiceNo,
    kind,
    status,
    warehouseFrom,
    warehouseTo,
  });

  // If client requested approved on create, apply immediately
  if (status === "approved") {
    try {
      const approved = await applyApproval(req, String(invoice._id));
      return res.status(201).json({ invoice: approved });
    } catch (e: any) {
      // rollback status to pending if approval fails
      await Invoice.findByIdAndUpdate(invoice._id, { status: "pending" });
      return res.status(e?.statusCode ?? 400).json({ message: e?.message ?? "Approval failed" });
    }
  }

  res.status(201).json({ invoice });
});

invoicesRouter.patch("/:id/status", async (req: AuthedRequest, res) => {
  const parsed = z.object({ status: StatusEnum }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid input" });

  const target = parsed.data.status;
  const invoice = await Invoice.findById(req.params.id);
  if (!invoice) return res.status(404).json({ message: "Not found" });

  if (target === "approved") {
    try {
      const approved = await applyApproval(req, String(invoice._id));
      return res.json({ invoice: approved });
    } catch (e: any) {
      return res.status(e?.statusCode ?? 400).json({ message: e?.message ?? "Approval failed" });
    }
  }

  invoice.status = target;
  await invoice.save();
  await logAudit(req, "invoice.status_updated", "Invoice", String(invoice._id), { status: target });
  res.json({ invoice });
});
