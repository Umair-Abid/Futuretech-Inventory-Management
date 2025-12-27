import mongoose, { Schema, InferSchemaType } from "mongoose";

const SaleItemSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    nameSnapshot: { type: String, required: true },
    skuSnapshot: { type: String, required: true },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    warehouse: { type: String, enum: ["WH1", "WH2"], required: true },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const SaleSchema = new Schema(
  {
    billNo: { type: String, required: true, unique: true, index: true },
    items: { type: [SaleItemSchema], required: true },
    subTotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    tax: { type: Number, default: 0, min: 0 },
    total: { type: Number, required: true, min: 0 },
    paymentMethod: { type: String, enum: ["cash", "card", "bank", "mixed"], default: "cash" },
    customerName: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

export type SaleDoc = InferSchemaType<typeof SaleSchema> & { _id: mongoose.Types.ObjectId };

export const Sale = mongoose.models.Sale || mongoose.model("Sale", SaleSchema);
