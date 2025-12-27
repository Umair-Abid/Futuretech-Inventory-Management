import mongoose, { Schema, InferSchemaType } from "mongoose";

const InvoiceItemSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    skuSnapshot: { type: String, required: true },
    nameSnapshot: { type: String, required: true },
    quantity: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const InvoiceSchema = new Schema(
  {
    invoiceNo: { type: String, required: true, unique: true, index: true },
    transactionDate: { type: Date, required: true },
    warehouseFrom: { type: String, enum: ["WH1", "WH2"], required: true },
    warehouseTo: { type: String, enum: ["WH1", "WH2"] },
    kind: {
      type: String,
      enum: ["sale_invoice", "stock_in", "damaged", "retail", "wholesale", "stock_transfer"],
      required: true,
    },
    status: { type: String, enum: ["draft", "pending", "approved"], default: "draft" },
    comments: { type: String, trim: true, maxLength: 500 },
    items: { type: [InvoiceItemSchema], required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    approvedAt: { type: Date },
  },
  { timestamps: true }
);

export type InvoiceDoc = InferSchemaType<typeof InvoiceSchema> & { _id: mongoose.Types.ObjectId };

export const Invoice = mongoose.models.Invoice || mongoose.model("Invoice", InvoiceSchema);
