"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { useAuth } from "@/components/providers/auth-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

type Warehouse = "WH1" | "WH2";
type InvoiceKind = "sale_invoice" | "stock_in" | "damaged" | "retail" | "wholesale" | "stock_transfer";
type InvoiceStatus = "draft" | "pending" | "approved";

type Product = {
  _id: string;
  sku: string;
  name: string;
  imageUrl?: string;
  unitPrice: number;
  stocks: { wh1: number; wh2: number };
};

type Invoice = {
  _id: string;
  invoiceNo: string;
  transactionDate: string;
  warehouseFrom: Warehouse;
  warehouseTo?: Warehouse;
  kind: InvoiceKind;
  status: InvoiceStatus;
  comments?: string;
  items: { productId: string; skuSnapshot: string; nameSnapshot: string; quantity: number }[];
  createdAt: string;
};

function fmtDateInput(d: Date) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function canExceedStock(kind: InvoiceKind) {
  return kind === "stock_in";
}

export default function SaleInvoicePage() {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const allowed = user?.role === "admin" || (user?.permissions ?? []).includes("invoices");

  const [loading, setLoading] = useState(false);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [selected, setSelected] = useState<Invoice | null>(null);

  // Builder state
  const [dateMode, setDateMode] = useState<"current" | "previous">("current");
  const [transactionDate, setTransactionDate] = useState<string>(fmtDateInput(new Date()));
  const [warehouseFrom, setWarehouseFrom] = useState<Warehouse>("WH1");
  const [warehouseTo, setWarehouseTo] = useState<Warehouse>("WH2");
  const qKind = (searchParams.get("kind") || "sale_invoice") as InvoiceKind;
  const initialKind: InvoiceKind = [
    "sale_invoice",
    "stock_in",
    "stock_transfer",
    "damage_loss",
    "return_refund",
  ].includes(qKind)
    ? qKind
    : "sale_invoice";

  const [kind, setKind] = useState<InvoiceKind>(initialKind);
  const [status, setStatus] = useState<InvoiceStatus>("approved");
  const [comments, setComments] = useState<string>("");

  const [query, setQuery] = useState<string>("");
  const [suggestions, setSuggestions] = useState<Product[]>([]);
  const [searching, setSearching] = useState(false);
  const searchAbort = useRef<AbortController | null>(null);

  const [lines, setLines] = useState<{ product: Product; quantity: number }[]>([]);

  const resetBuilder = () => {
    setDateMode("current");
    setTransactionDate(fmtDateInput(new Date()));
    setWarehouseFrom("WH1");
    setWarehouseTo("WH2");
    setKind("sale_invoice");
    setStatus("approved");
    setComments("");
    setQuery("");
    setSuggestions([]);
    setLines([]);
    setSelected(null);
  };

  const loadInvoices = async () => {
    const { data } = await api.client.get("/invoices");
    setInvoices(data.invoices);
  };

  useEffect(() => {
    if (!allowed) return;
    loadInvoices().catch((e) => alert(e?.response?.data?.message ?? "Failed to load invoices"));
  }, [allowed]);

  useEffect(() => {
    if (dateMode === "current") setTransactionDate(fmtDateInput(new Date()));
  }, [dateMode]);

  useEffect(() => {
    if (!allowed) return;
    const q = query.trim();
    if (!q) {
      setSuggestions([]);
      return;
    }

    const looksLikeId = /^[a-fA-F0-9]{24}$/.test(q);

    setSearching(true);
    searchAbort.current?.abort();
    const controller = new AbortController();
    searchAbort.current = controller;

    const t = setTimeout(async () => {
      try {
        if (looksLikeId) {
          const { data } = await api.client.get(`/products/${q}`, { signal: controller.signal as any });
          setSuggestions(data.product ? [data.product] : []);
        } else {
          const { data } = await api.client.get(`/products?q=${encodeURIComponent(q)}`, { signal: controller.signal as any });
          setSuggestions((data.products ?? []).slice(0, 8));
        }
      } catch (e: any) {
        if (e?.code === "ERR_CANCELED") return;
        setSuggestions([]);
      } finally {
        setSearching(false);
      }
    }, 200);

    return () => clearTimeout(t);
  }, [query, allowed]);

  const stockFor = (p: Product) => (warehouseFrom === "WH1" ? p.stocks.wh1 : p.stocks.wh2);
  const isStockOutKind = useMemo(() => !canExceedStock(kind) && kind !== "stock_transfer", [kind]);

  const addProduct = (p: Product) => {
    setLines((prev) => {
      if (prev.some((x) => x.product._id === p._id)) return prev;
      return [{ product: p, quantity: 1 }, ...prev];
    });
    setQuery("");
    setSuggestions([]);
  };

  const setQty = (productId: string, quantity: number) => {
    setLines((prev) =>
      prev.map((l) => {
        if (l.product._id !== productId) return l;
        const qty = Math.max(0, Math.floor(quantity));
        const max = canExceedStock(kind) ? qty : stockFor(l.product);
        const clamped = canExceedStock(kind) ? qty : Math.min(qty, max);
        return { ...l, quantity: clamped };
      })
    );
  };

  const removeLine = (productId: string) => {
    setLines((prev) => prev.filter((l) => l.product._id !== productId));
  };

  const submit = async () => {
    const items = lines.map((l) => ({ productId: l.product._id, quantity: l.quantity })).filter((i) => i.quantity > 0);
    if (items.length === 0) {
      alert("Add at least 1 product with quantity > 0");
      return;
    }
    if (kind === "stock_transfer" && warehouseTo === warehouseFrom) {
      alert("Warehouses must be different for stock transfer");
      return;
    }

    // client-side stock guard for stock-out types
    if (!canExceedStock(kind) && kind !== "stock_transfer") {
      for (const l of lines) {
        if (l.quantity <= 0) continue;
        const available = stockFor(l.product);
        if (l.quantity > available) {
          alert(`Quantity cannot be greater than available stock (${available}) for ${l.product.sku}`);
          return;
        }
      }
    }
    if (kind === "stock_transfer") {
      for (const l of lines) {
        if (l.quantity <= 0) continue;
        const available = stockFor(l.product);
        if (l.quantity > available) {
          alert(`Transfer quantity cannot exceed available stock (${available}) for ${l.product.sku}`);
          return;
        }
      }
    }

    setLoading(true);
    try {
      const body: any = {
        transactionDate,
        warehouseFrom,
        kind,
        status,
        comments: comments.trim() || undefined,
        items,
      };
      if (kind === "stock_transfer") body.warehouseTo = warehouseTo;

      const { data } = await api.client.post("/invoices", body);
      setSelected(data.invoice);
      await loadInvoices();
      // If approved, stocks were already applied. Reset builder for next invoice.
      resetBuilder();
    } catch (e: any) {
      alert(e?.response?.data?.message ?? "Failed to create invoice");
    } finally {
      setLoading(false);
    }
  };

  const statusBadge = (s: InvoiceStatus) => {
    if (s === "approved") return <Badge>Approved</Badge>;
    if (s === "pending") return <Badge variant="secondary">Pending</Badge>;
    return <Badge variant="outline">Draft</Badge>;
  };

  if (!allowed) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Sale Invoice</CardTitle>
          <CardDescription>You don’t have access to this page.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Sale Invoice</h1>
        <p className="text-sm text-muted-foreground">
          Create invoices for sales, stock-in, damaged items, wholesale/retail, and stock transfers — with draft/pending/approved workflow.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[420px,1fr]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Recent</CardTitle>
            <CardDescription>Latest invoices across all statuses</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between gap-2">
              <Button variant="secondary" onClick={() => loadInvoices()} disabled={loading}>Refresh</Button>
              <Button onClick={resetBuilder} disabled={loading}>New Invoice</Button>
            </div>

            <div className="mt-4 space-y-2 max-h-[520px] overflow-auto pr-1">
              {invoices.length === 0 ? (
                <div className="text-sm text-muted-foreground">No invoices yet.</div>
              ) : (
                invoices.map((inv) => (
                  <button
                    key={inv._id}
                    onClick={() => setSelected(inv)}
                    className="w-full text-left rounded-2xl border p-3 hover:bg-muted transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-medium">{inv.invoiceNo}</div>
                      {statusBadge(inv.status)}
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {new Date(inv.transactionDate).toLocaleDateString()} • {inv.kind.replaceAll("_", " ")} • {inv.warehouseFrom}
                      {inv.warehouseTo ? ` → ${inv.warehouseTo}` : ""}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">{inv.items?.length ?? 0} items</div>
                  </button>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Invoice Builder</CardTitle>
            <CardDescription>
              Select date, warehouse, invoice type, then add products by SKU/Barcode/Product ID or name.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Date</Label>
                <div className="flex gap-2">
                  <select
                    value={dateMode}
                    onChange={(e) => setDateMode(e.target.value as any)}
                    className="h-10 rounded-xl border bg-background px-3 text-sm"
                  >
                    <option value="current">Current</option>
                    <option value="previous">Previous</option>
                  </select>
                  <Input
                    type="date"
                    value={transactionDate}
                    onChange={(e) => setTransactionDate(e.target.value)}
                    disabled={dateMode === "current"}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Warehouse</Label>
                <div className="flex gap-2">
                  <select
                    value={warehouseFrom}
                    onChange={(e) => setWarehouseFrom(e.target.value as Warehouse)}
                    className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
                  >
                    <option value="WH1">Warehouse 1</option>
                    <option value="WH2">Warehouse 2</option>
                  </select>

                  {kind === "stock_transfer" && (
                    <select
                      value={warehouseTo}
                      onChange={(e) => setWarehouseTo(e.target.value as Warehouse)}
                      className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
                    >
                      <option value="WH1">To WH1</option>
                      <option value="WH2">To WH2</option>
                    </select>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Invoice Type</Label>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as InvoiceKind)}
                  className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
                >
                  <option value="sale_invoice">Sale Invoice</option>
                  <option value="retail">Retail</option>
                  <option value="wholesale">Wholesale</option>
                  <option value="stock_in">Stock In</option>
                  <option value="damaged">Damaged</option>
                  <option value="stock_transfer">Stock Transfer</option>
                </select>
                <div className="text-xs text-muted-foreground">
                  {canExceedStock(kind)
                    ? "Stock In can increase stock (no max limit)."
                    : kind === "stock_transfer"
                    ? "Transfer decreases stock from selected warehouse and increases in the target warehouse."
                    : "This type reduces stock from the selected warehouse (qty cannot exceed available)."}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Status</Label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as InvoiceStatus)}
                  className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
                >
                  <option value="draft">Draft</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                </select>
                <div className="text-xs text-muted-foreground">
                  Approved will apply stock immediately. Draft/Pending will not change stock.
                </div>
              </div>
            </div>

            <div className="mt-6 space-y-2">
              <Label>Add Products</Label>
              <div className="relative">
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by SKU/Barcode, Product ID, or Name…"
                />
                {(searching || suggestions.length > 0) && query.trim() && (
                  <div className="absolute z-20 mt-2 w-full rounded-2xl border bg-background shadow-lg overflow-hidden">
                    {searching && <div className="p-3 text-sm text-muted-foreground">Searching…</div>}
                    {!searching && suggestions.length === 0 && (
                      <div className="p-3 text-sm text-muted-foreground">No results</div>
                    )}
                    {!searching && suggestions.length > 0 && (
                      <div className="max-h-64 overflow-auto">
                        {suggestions.map((p) => (
                          <button
                            key={p._id}
                            type="button"
                            onClick={() => addProduct(p)}
                            className="w-full text-left px-3 py-2 hover:bg-muted"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="font-medium">{p.sku}</div>
                              <div className="text-xs text-muted-foreground">
                                Avail: {warehouseFrom === "WH1" ? p.stocks.wh1 : p.stocks.wh2}
                              </div>
                            </div>
                            <div className="text-xs text-muted-foreground truncate">{p.name}</div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6">
              <div className="text-sm font-medium">Items</div>
              <div className="mt-2 overflow-auto rounded-2xl border">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-muted-foreground border-b">
                      <th className="p-3">Product</th>
                      <th className="p-3">Available</th>
                      <th className="p-3">Qty</th>
                      <th className="p-3"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.length === 0 ? (
                      <tr>
                        <td className="p-3 text-muted-foreground" colSpan={4}>
                          Add products to start building an invoice.
                        </td>
                      </tr>
                    ) : (
                      lines.map((l) => {
                        const available = stockFor(l.product);
                        const maxHint = canExceedStock(kind) ? undefined : available;
                        return (
                          <tr key={l.product._id} className="border-b last:border-0">
                            <td className="p-3">
                              <div className="font-medium">{l.product.sku}</div>
                              <div className="text-xs text-muted-foreground truncate">{l.product.name}</div>
                            </td>
                            <td className="p-3">{available}</td>
                            <td className="p-3">
                              <Input
                                type="number"
                                min={0}
                                max={maxHint}
                                value={l.quantity}
                                onChange={(e) => setQty(l.product._id, Number(e.target.value))}
                                className="w-28"
                              />
                              {!canExceedStock(kind) && l.quantity > available && (
                                <div className="text-xs text-red-500 mt-1">Max {available}</div>
                              )}
                            </td>
                            <td className="p-3 text-right">
                              <Button variant="secondary" onClick={() => removeLine(l.product._id)}>
                                Remove
                              </Button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-6 space-y-2">
              <Label>Comments</Label>
              <textarea
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder="Add remarks (optional)…"
                className="min-h-[96px] w-full rounded-2xl border bg-background p-3 text-sm"
                maxLength={500}
              />
              <div className="text-xs text-muted-foreground">{comments.length}/500</div>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row sm:items-center gap-2 justify-end">
              <Button variant="secondary" onClick={resetBuilder} disabled={loading}>
                Clear
              </Button>
              <Button onClick={submit} disabled={loading}>
                {loading ? "Saving…" : status === "approved" ? "Create & Approve" : "Create Invoice"}
              </Button>
            </div>

            {selected && (
              <div className="mt-8 rounded-2xl border p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold">{selected.invoiceNo}</div>
                  {statusBadge(selected.status)}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {new Date(selected.transactionDate).toLocaleDateString()} • {selected.kind.replaceAll("_", " ")} • {selected.warehouseFrom}
                  {selected.warehouseTo ? ` → ${selected.warehouseTo}` : ""}
                </div>
                {selected.comments && <div className="mt-2 text-sm">{selected.comments}</div>}
                <div className="mt-3 text-sm font-medium">Items</div>
                <div className="mt-2 overflow-auto rounded-2xl border">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-muted-foreground border-b">
                        <th className="p-3">SKU</th>
                        <th className="p-3">Name</th>
                        <th className="p-3">Qty</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selected.items.map((i, idx) => (
                        <tr key={idx} className="border-b last:border-0">
                          <td className="p-3">{i.skuSnapshot}</td>
                          <td className="p-3">{i.nameSnapshot}</td>
                          <td className="p-3">{i.quantity}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
