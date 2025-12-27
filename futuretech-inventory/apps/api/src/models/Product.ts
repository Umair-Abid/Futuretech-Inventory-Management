import mongoose, { Schema, InferSchemaType } from "mongoose";

const WarehouseStockSchema = new Schema(
  {
    wh1: { type: Number, default: 0, min: 0 },
    wh2: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const ProductSchema = new Schema(
  {
    sku: { type: String, required: true, trim: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    imageUrl: { type: String },
    unitPrice: { type: Number, required: true, min: 0 },
    // 0 means "no low-stock warning" until user sets it
    lowStockThreshold: { type: Number, default: 0, min: 0 },
    stocks: { type: WarehouseStockSchema, default: () => ({}) },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export type ProductDoc = InferSchemaType<typeof ProductSchema> & { _id: mongoose.Types.ObjectId };

export const Product = mongoose.models.Product || mongoose.model("Product", ProductSchema);
