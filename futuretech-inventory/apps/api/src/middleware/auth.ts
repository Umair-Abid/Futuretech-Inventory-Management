import { Request, Response, NextFunction } from "express";
import { verifyJwt } from "../utils/jwt";

export type AuthedRequest = Request & { user?: { id: string; role: "admin" | "staff"; permissions: string[] } };

export function authRequired(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;

  if (!token) return res.status(401).json({ message: "Unauthorized" });

  try {
    const payload = verifyJwt(token);
    req.user = { id: payload.sub, role: payload.role, permissions: payload.permissions ?? [] };
    return next();
  } catch {
    return res.status(401).json({ message: "Invalid token" });
  }
}

export function requireRole(role: "admin") {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (req.user?.role !== role) return res.status(403).json({ message: "Forbidden" });
    return next();
  };
}

export function requirePermission(permission: string) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const perms = req.user?.permissions ?? [];
    if (req.user?.role === "admin") return next();
    if (!perms.includes(permission)) return res.status(403).json({ message: "Missing permission", permission });
    return next();
  };
}
