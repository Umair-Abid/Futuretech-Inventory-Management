"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function NewProductPage() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [form, setForm] = useState({
    sku: "",
    name: "",
    unitPrice: 0,
    lowStockThreshold: 0,
  });

  const uploadImageIfAny = async (): Promise<string | undefined> => {
    if (!imageFile) return undefined;
    const fd = new FormData();
    fd.append("file", imageFile);
    const { data } = await api.client.post("/upload/product-image", fd, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data?.url;
  };

  const onSave = async () => {
    if (!form.sku.trim() || !form.name.trim()) {
      alert("SKU and Name are required");
      return;
    }
    setSaving(true);
    try {
      const imageUrl = await uploadImageIfAny();
      await api.client.post("/products", {
        ...form,
        imageUrl,
      });
      router.push("/products");
    } catch (e: any) {
      alert(e?.response?.data?.message || "Failed to create product");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">New Product</h1>
        <p className="text-sm text-muted-foreground">Create a product and upload its image</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add product</CardTitle>
          <CardDescription>Upload an image (optional). Image URL is stored in MongoDB.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-5">
            <div className="space-y-2">
              <Label>SKU</Label>
              <Input value={form.sku} onChange={(e) => setForm((s) => ({ ...s, sku: e.target.value }))} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>Name</Label>
              <Input value={form.name} onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Unit price</Label>
              <Input
                type="number"
                value={form.unitPrice}
                onChange={(e) => setForm((s) => ({ ...s, unitPrice: Number(e.target.value) }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Low-stock threshold</Label>
              <Input
                type="number"
                value={form.lowStockThreshold}
                onChange={(e) => setForm((s) => ({ ...s, lowStockThreshold: Math.max(0, Number(e.target.value)) }))}
              />
            </div>

            <div className="space-y-2 md:col-span-5">
              <Label>Product image (optional)</Label>
              <Input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setImageFile(f);
                  setImagePreview(f ? URL.createObjectURL(f) : null);
                }}
              />
              {imagePreview ? (
                <div className="mt-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imagePreview} alt="Preview" className="h-28 w-28 rounded object-cover border" />
                </div>
              ) : null}
            </div>
          </div>

          <div className="mt-4 flex gap-2">
            <Button variant="secondary" onClick={() => router.push("/products")} disabled={saving}>
              Back
            </Button>
            <Button onClick={onSave} disabled={saving}>
              {saving ? "Saving..." : "Save product"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
