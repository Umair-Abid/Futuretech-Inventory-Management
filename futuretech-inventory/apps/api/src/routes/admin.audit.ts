import { Router } from "express";
import { z } from "zod";
import { authRequired, requirePermission } from "../middleware/auth";
import { AuditLog } from "../models/AuditLog";

export const adminAuditRouter = Router();

adminAuditRouter.use(authRequired, requirePermission("audit"));

const querySchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  q: z.string().optional(),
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

adminAuditRouter.get("/audit", async (req, res) => {
  const parsed = querySchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ message: "Invalid query" });

  const from = parseDate(parsed.data.from, new Date(Date.now() - 1000 * 60 * 60 * 24 * 7));
  const to = parseDate(parsed.data.to, new Date());
  const q = (parsed.data.q ?? "").trim();

  const filter: any = { createdAt: { $gte: from, $lte: to } };
  if (q) {
    const r = new RegExp(q, "i");
    filter.$or = [{ action: r }, { entityType: r }, { entityId: r }, { actorEmail: r }, { actorName: r }];
  }

  const logs = await AuditLog.find(filter).sort({ createdAt: -1 }).limit(500);
  res.json({ from, to, logs });
});

adminAuditRouter.get("/audit.csv", async (req, res) => {
  const parsed = querySchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ message: "Invalid query" });

  const from = parseDate(parsed.data.from, new Date(Date.now() - 1000 * 60 * 60 * 24 * 7));
  const to = parseDate(parsed.data.to, new Date());
  const q = (parsed.data.q ?? "").trim();

  const filter: any = { createdAt: { $gte: from, $lte: to } };
  if (q) {
    const r = new RegExp(q, "i");
    filter.$or = [{ action: r }, { entityType: r }, { entityId: r }, { actorEmail: r }, { actorName: r }];
  }

  const logs = await AuditLog.find(filter).sort({ createdAt: -1 }).limit(2000);

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", "attachment; filename=audit-logs.csv");

  const header = ["createdAt", "action", "entityType", "entityId", "actorEmail", "actorName", "ip", "meta"].join(",");
  const lines = logs.map((l) =>
    [
      l.createdAt?.toISOString?.() ?? "",
      l.action,
      l.entityType,
      l.entityId ?? "",
      l.actorEmail ?? "",
      l.actorName ?? "",
      l.ip ?? "",
      JSON.stringify(l.meta ?? {}),
    ]
      .map(escapeCsv)
      .join(",")
  );

  res.send([header, ...lines].join("\n"));
});
