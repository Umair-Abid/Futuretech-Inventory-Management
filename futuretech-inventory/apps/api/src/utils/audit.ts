import { AuthedRequest } from "../middleware/auth";
import { User } from "../models/User";
import { AuditLog } from "../models/AuditLog";

export async function logAudit(
  req: AuthedRequest,
  action: string,
  entityType: string,
  entityId?: string,
  meta?: Record<string, any>
) {
  try {
    const actorId = req.user?.id;
    let actorEmail: string | undefined;
    let actorName: string | undefined;

    if (actorId) {
      const u = await User.findById(actorId).select("email name");
      actorEmail = u?.email;
      actorName = u?.name;
    }

    await AuditLog.create({
      action,
      entityType,
      entityId,
      actorId: actorId ? actorId : undefined,
      actorEmail,
      actorName,
      ip: (req.headers["x-forwarded-for"] as string) || req.ip,
      meta,
    });
  } catch {
    // never block user flow
  }
}
