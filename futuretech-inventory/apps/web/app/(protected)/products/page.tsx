"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";

type Product = {
  _id: string;
  sku: string;
  name: string;
  imageUrl?: string;
  unitPrice: number;
  lowStockThreshold: number;
  stocks: { wh1: number; wh2: number };
};

type StockAction =
  | { type: "in" | "out"; product: Product; open: true }
  | { type: "transfer"; product: Product; open: true }
  | { type: null; product: null; open: false };

export default function ProductsPage() {
  const [q, setQ] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);

  const [action, setAction] = useState<StockAction>({ type: null, product: null, open: false });
  const [warehouse, setWarehouse] = useState<"WH1" | "WH2">("WH1");
  const [qty, setQty] = useState<number>(1);
  const [note, setNote] = useState<string>("");
  const [fromWh, setFromWh] = useState<"WH1" | "WH2">("WH1");
  const [toWh, setToWh] = useState<"WH1" | "WH2">("WH2");

  const resetActionForm = () => {
    setWarehouse("WH1");
    setQty(1);
    setNote("");
    setFromWh("WH1");
    setToWh("WH2");
  };

  const refresh = async () => {
    setLoading(true);
    try {
      const { data } = await api.client.get("/products", { params: { q } });
      setProducts(data.products);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh().catch((e) => alert(e?.response?.data?.message ?? "Failed"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    if (!q.trim()) return products;
    const s = q.trim().toLowerCase();
    return products.filter((p) => p.name.toLowerCase().includes(s) || p.sku.toLowerCase().includes(s));
  }, [q, products]);

  const openStock = (type: "in" | "out", product: Product, wh: "WH1" | "WH2") => {
    resetActionForm();
    setWarehouse(wh);
    setAction({ type, product, open: true });
  };

  const openTransfer = (product: Product) => {
    resetActionForm();
    setAction({ type: "transfer", product, open: true });
  };

  const submitAction = async () => {
    if (!action.open || !action.product || !action.type) return;
    if (!qty || qty < 1) return alert("Quantity must be at least 1");

    if (action.type === "in") {
      await api.client.post("/inventory/stock-in", {
        productId: action.product._id,
        warehouse,
        quantity: qty,
        note: note || "Manual stock in",
      });
    }

    if (action.type === "out") {
      await api.client.post("/inventory/stock-out", {
        productId: action.product._id,
        warehouse,
        quantity: qty,
        note: note || "Manual stock out",
      });
    }

    if (action.type === "transfer") {
      if (fromWh === toWh) return alert("From and To warehouse cannot be the same");
      await api.client.post("/inventory/transfer", {
        productId: action.product._id,
        fromWarehouse: fromWh,
        toWarehouse: toWh,
        quantity: qty,
        note: note || "Transfer",
      });
    }

    setAction({ type: null, product: null, open: false });
    await refresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Products</h1>
        <p className="text-sm text-muted-foreground">Manage products + inventory across WH1 and WH2</p>
      </div>

      <div className="flex items-center justify-end">
        <Button asChild>
          <Link href="/products/new">New Product</Link>
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Inventory list</CardTitle>
            <CardDescription>{loading ? "Loading..." : `${products.length} products`}</CardDescription>
          </div>
          <div className="w-full max-w-xs">
            <Input placeholder="Search by name or SKU" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted-foreground border-b">
                  <th className="py-3 pr-4">Product</th>
                  <th className="py-3 pr-4">Price</th>
                  <th className="py-3 pr-4">WH1</th>
                  <th className="py-3 pr-4">WH2</th>
                  <th className="py-3 pr-4">Stock in hand</th>
                  <th className="py-3 pr-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => {
                  const total = (p.stocks?.wh1 ?? 0) + (p.stocks?.wh2 ?? 0);
                  const low = total <= (p.lowStockThreshold ?? 0);
                  return (
                    <tr key={p._id} className="border-b">
                      <td className="py-3 pr-4">
                        <div className="font-medium">{p.name}</div>
                        <div className="text-xs text-muted-foreground">{p.sku}</div>
                      </td>
                      <td className="py-3 pr-4">${p.unitPrice}</td>
                      <td className="py-3 pr-4">{p.stocks?.wh1 ?? 0}</td>
                      <td className="py-3 pr-4">{p.stocks?.wh2 ?? 0}</td>
                      <td className="py-3 pr-4">
                        <Badge variant={low ? "default" : "secondary"}>{total}</Badge>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" variant="secondary" onClick={() => openStock("in", p, "WH1")}>Stock In WH1</Button>
                          <Button size="sm" variant="secondary" onClick={() => openStock("in", p, "WH2")}>Stock In WH2</Button>
                          <Button size="sm" variant="outline" onClick={() => openStock("out", p, "WH1")}>Stock Out WH1</Button>
                          <Button size="sm" variant="outline" onClick={() => openStock("out", p, "WH2")}>Stock Out WH2</Button>
                          <Button size="sm" variant="outline" onClick={() => openTransfer(p)}>Transfer</Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!filtered.length && (
                  <tr>
                    <td className="py-6 text-muted-foreground" colSpan={6}>
                      No products found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={action.open}
        onOpenChange={(o) => {
          if (!o) setAction({ type: null, product: null, open: false });
        }}
        title={
          action.type === "transfer"
            ? `Transfer stock — ${action.product?.name ?? ""}`
            : action.type
              ? `${action.type === "in" ? "Stock In" : "Stock Out"} — ${action.product?.name ?? ""}`
              : ""
        }
        description={action.product ? `SKU: ${action.product.sku}` : undefined}
        footer={
          <>
            <Button variant="outline" onClick={() => setAction({ type: null, product: null, open: false })}>
              Cancel
            </Button>
            <Button onClick={submitAction}>Save</Button>
          </>
        }
      >
        {action.type && action.type !== "transfer" && (
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Warehouse</Label>
                <select
                  className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
                  value={warehouse}
                  onChange={(e) => setWarehouse(e.target.value as any)}
                >
                  <option value="WH1">WH1</option>
                  <option value="WH2">WH2</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label>Quantity</Label>
                <Input type="number" min={1} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value)))} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Note (optional)</Label>
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g., supplier delivery / adjustment" />
            </div>
          </div>
        )}

        {action.type === "transfer" && (
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>From</Label>
                <select className="h-10 w-full rounded-xl border bg-background px-3 text-sm" value={fromWh} onChange={(e) => setFromWh(e.target.value as any)}>
                  <option value="WH1">WH1</option>
                  <option value="WH2">WH2</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label>To</Label>
                <select className="h-10 w-full rounded-xl border bg-background px-3 text-sm" value={toWh} onChange={(e) => setToWh(e.target.value as any)}>
                  <option value="WH1">WH1</option>
                  <option value="WH2">WH2</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Quantity</Label>
                <Input type="number" min={1} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value)))} />
              </div>
              <div className="space-y-2">
                <Label>Note (optional)</Label>
                <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g., shift stock" />
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              This will decrease stock from the <span className="font-medium">From</span> warehouse and increase stock in the <span className="font-medium">To</span> warehouse.
            </p>
          </div>
        )}
      </Dialog>
    </div>
  );
}
