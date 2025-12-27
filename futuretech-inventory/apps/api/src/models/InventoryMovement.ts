import mongoose, { Schema, InferSchemaType } from "mongoose";

const MovementSchema = new Schema(
  {
    type: { type: String, enum: ["in", "out", "transfer"], required: true },
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    quantity: { type: Number, required: true, min: 1 },
    fromWarehouse: { type: String, enum: ["WH1", "WH2"] },
    toWarehouse: { type: String, enum: ["WH1", "WH2"] },
    note: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

export type MovementDoc = InferSchemaType<typeof MovementSchema> & { _id: mongoose.Types.ObjectId };

export const InventoryMovement =
  mongoose.models.InventoryMovement || mongoose.model("InventoryMovement", MovementSchema);
