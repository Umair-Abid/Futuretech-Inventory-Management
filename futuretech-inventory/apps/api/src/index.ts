import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import path from "path";
import fs from "fs";

import { ENV } from "./config/env";
import { connectDb } from "./config/db";
import { notFound, errorHandler } from "./middleware/error";
import { authRouter } from "./routes/auth";
import { meRouter } from "./routes/me";
import { productsRouter } from "./routes/products";
import { inventoryRouter } from "./routes/inventory";
import { posRouter } from "./routes/pos";
import { reportsRouter } from "./routes/reports";
import { invoicesRouter } from "./routes/invoices";
import { adminUsersRouter } from "./routes/admin.users";
import { adminAuditRouter } from "./routes/admin.audit";
import { uploadRouter } from "./routes/upload";
import { seedAdminIfNeeded } from "./seed/seedAdmin";

async function main() {
  await connectDb();
  await seedAdminIfNeeded();

  const app = express();

  // Serve uploaded files
  const uploadsRoot = path.join(process.cwd(), "uploads");
  if (!fs.existsSync(uploadsRoot)) fs.mkdirSync(uploadsRoot);
  app.use("/uploads", express.static(uploadsRoot));

  app.use(
    cors({
      origin: (origin, cb) => cb(null, true),
      credentials: true,
      allowedHeaders: ["Content-Type", "Authorization"],
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    })
  );
  app.use(helmet());
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use(morgan("dev"));
  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 300,
      standardHeaders: "draft-7",
      legacyHeaders: false,
    })
  );

  app.get("/health", (req, res) => res.json({ ok: true, name: "FutureTech Inventory API" }));

  app.use("/auth", authRouter);
  app.use("/me", meRouter);
  app.use("/products", productsRouter);
  app.use("/upload", uploadRouter);
  app.use("/inventory", inventoryRouter);
  app.use("/pos", posRouter);
  app.use("/invoices", invoicesRouter);
  app.use("/reports", reportsRouter);
  app.use("/admin/users", adminUsersRouter);
  app.use("/admin", adminAuditRouter);

  app.use(notFound);
  app.use(errorHandler);

  app.listen(ENV.PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`[api] listening on :${ENV.PORT}`);
  });
}

main().catch((e) => {
  // eslint-disable-next-line no-console
  console.error(e);
  process.exit(1);
});
