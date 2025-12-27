import mongoose, { Schema, InferSchemaType } from "mongoose";

const PermissionSchema = new Schema(
  {
    key: { type: String, required: true },
  },
  { _id: false }
);

const UserSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["admin", "staff"], default: "staff" },
    status: { type: String, enum: ["pending", "active", "disabled"], default: "pending" },
    permissions: { type: [String], default: ["dashboard", "products", "pos", "invoices", "reports", "profile"] },
    resetPasswordTokenHash: { type: String },
    resetPasswordExpiresAt: { type: Date },
  },
  { timestamps: true }
);

export type UserDoc = InferSchemaType<typeof UserSchema> & { _id: mongoose.Types.ObjectId };

export const User = mongoose.models.User || mongoose.model("User", UserSchema);
