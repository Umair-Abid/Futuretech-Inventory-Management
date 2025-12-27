"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type Product = { _id: string; sku: string; name: string; stocks: { wh1: number; wh2: number } };

export default function OutOfStockPage() {
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    api.client.get("/products/out").then((r) => setProducts(r.data.products)).catch((e) => alert(e?.response?.data?.message ?? "Failed"));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Out of stock</h1>
        <p className="text-sm text-muted-foreground">Products with zero stock across both warehouses</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Out of stock items</CardTitle>
          <CardDescription>{products.length} products</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted-foreground border-b">
                  <th className="py-3 pr-4">Product</th>
                  <th className="py-3 pr-4">WH1</th>
                  <th className="py-3 pr-4">WH2</th>
                  <th className="py-3 pr-4">Total</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p._id} className="border-b">
                    <td className="py-3 pr-4">
                      <div className="font-medium">{p.name}</div>
                      <div className="text-xs text-muted-foreground">{p.sku}</div>
                    </td>
                    <td className="py-3 pr-4">{p.stocks?.wh1 ?? 0}</td>
                    <td className="py-3 pr-4">{p.stocks?.wh2 ?? 0}</td>
                    <td className="py-3 pr-4">
                      <Badge>0</Badge>
                    </td>
                  </tr>
                ))}
                {!products.length && (
                  <tr>
                    <td className="py-6 text-muted-foreground" colSpan={4}>
                      No out of stock items 🎉
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
