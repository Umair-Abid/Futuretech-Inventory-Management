import mongoose, { Schema } from "mongoose";

const AuditLogSchema = new Schema(
  {
    action: { type: String, required: true, index: true },
    entityType: { type: String, required: true, index: true },
    entityId: { type: String },
    actorId: { type: Schema.Types.ObjectId, ref: "User" },
    actorEmail: { type: String },
    actorName: { type: String },
    ip: { type: String },
    meta: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

AuditLogSchema.index({ createdAt: -1 });

export const AuditLog = mongoose.model("AuditLog", AuditLogSchema);
