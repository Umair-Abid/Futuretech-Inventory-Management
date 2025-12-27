"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";

type Product = { _id: string; sku: string; name: string; unitPrice: number; stocks: { wh1: number; wh2: number } };
type CartLine = { product: Product; quantity: number; warehouse: "WH1" | "WH2" };

type Sale = {
  _id: string;
  billNo: string;
  customerName?: string;
  paymentMethod: string;
  subTotal: number;
  discount: number;
  tax: number;
  total: number;
  createdAt: string;
  items: Array<{
    productId: string;
    nameSnapshot: string;
    skuSnapshot: string;
    unitPrice: number;
    quantity: number;
    warehouse: "WH1" | "WH2";
    lineTotal: number;
  }>;
};

function money(n: number) {
  return `$${n.toFixed(2)}`;
}

function printInvoice(sale: Sale) {
  const rows = sale.items
    .map(
      (i) => `
      <tr>
        <td>${i.skuSnapshot}</td>
        <td>${i.nameSnapshot}</td>
        <td>${i.warehouse}</td>
        <td style="text-align:right">${i.quantity}</td>
        <td style="text-align:right">${money(i.unitPrice)}</td>
        <td style="text-align:right">${money(i.lineTotal)}</td>
      </tr>`
    )
    .join("\n");

  const html = `
  <html>
    <head>
      <meta charset="utf-8" />
      <title>Invoice ${sale.billNo}</title>
      <style>
        body{font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto; padding:24px; color:#111;}
        .header{display:flex; justify-content:space-between; gap:16px;}
        .brand{font-weight:800; font-size:18px;}
        .muted{color:#666; font-size:12px;}
        table{width:100%; border-collapse:collapse; margin-top:16px; font-size:12px;}
        th,td{border-bottom:1px solid #e5e7eb; padding:8px; vertical-align:top;}
        th{background:#f9fafb; text-align:left;}
        .totals{margin-top:16px; width:280px; margin-left:auto; font-size:12px;}
        .totals .row{display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px dashed #e5e7eb;}
        .totals .row.total{font-weight:700; font-size:14px; border-bottom:none;}
        @media print{ .no-print{display:none;} body{padding:0;} }
      </style>
    </head>
    <body>
      <div class="header">
        <div>
          <div class="brand">FutureTech Inventory Management</div>
          <div class="muted">Invoice / POS Receipt</div>
        </div>
        <div style="text-align:right">
          <div><b>Bill:</b> ${sale.billNo}</div>
          <div class="muted">${new Date(sale.createdAt).toLocaleString()}</div>
          <div class="muted">Customer: ${sale.customerName ? sale.customerName : "Walk-in"}</div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>SKU</th>
            <th>Product</th>
            <th>WH</th>
            <th style="text-align:right">Qty</th>
            <th style="text-align:right">Price</th>
            <th style="text-align:right">Line</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>

      <div class="totals">
        <div class="row"><span>Sub total</span><span>${money(sale.subTotal)}</span></div>
        <div class="row"><span>Discount</span><span>${money(sale.discount)}</span></div>
        <div class="row"><span>Tax</span><span>${money(sale.tax)}</span></div>
        <div class="row total"><span>Total</span><span>${money(sale.total)}</span></div>
      </div>

      <div class="muted" style="margin-top:20px; text-align:center">Thank you!</div>
      <button class="no-print" onclick="window.print()" style="margin-top:16px; padding:10px 14px; border-radius:10px; border:1px solid #e5e7eb; background:#fff;">Print</button>
    </body>
  </html>`;

  const w = window.open("", "_blank", "noopener,noreferrer");
  if (!w) return;
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.focus();
}

export default function PosPage() {
  const [q, setQ] = useState("");
  const [scanSku, setScanSku] = useState("");
  const scanRef = useRef<HTMLInputElement | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [discount, setDiscount] = useState(0);
  const [tax, setTax] = useState(0);

  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const [invoiceOpen, setInvoiceOpen] = useState(false);

  const refreshProducts = async () => {
    const { data } = await api.client.get("/products", { params: { q } });
    setProducts(data.products);
  };

  useEffect(() => {
    refreshProducts().catch(() => {});
    // Autofocus scanner field (helps barcode scanners)
    const t = setTimeout(() => scanRef.current?.focus(), 200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addToCart = (p: Product) => {
    setCart((prev) => {
      const existing = prev.find((l) => l.product._id === p._id);
      if (existing) return prev.map((l) => (l.product._id === p._id ? { ...l, quantity: l.quantity + 1 } : l));
      return [{ product: p, quantity: 1, warehouse: "WH1" }, ...prev];
    });
  };

  const addBySku = async (sku: string) => {
    const normalized = sku.trim();
    if (!normalized) return;
    const { data } = await api.client.get("/products", { params: { q: normalized } });
    const match = (data.products as Product[]).find((p) => p.sku.toLowerCase() === normalized.toLowerCase());
    if (!match) {
      alert(`SKU not found: ${normalized}`);
      return;
    }
    addToCart(match);
  };

  const totals = useMemo(() => {
    const sub = cart.reduce((sum, l) => sum + l.product.unitPrice * l.quantity, 0);
    const total = Math.max(0, sub - discount + tax);
    return { sub, total };
  }, [cart, discount, tax]);

  const checkout = async () => {
    if (!cart.length) return;
    const payload = {
      customerName: customerName || undefined,
      paymentMethod: "cash",
      discount,
      tax,
      items: cart.map((l) => ({ productId: l.product._id, quantity: l.quantity, warehouse: l.warehouse })),
    };
    const { data } = await api.client.post("/pos/checkout", payload);
    setLastSale(data.sale);
    setInvoiceOpen(true);
    setCart([]);
    setCustomerName("");
    setDiscount(0);
    setTax(0);
    setScanSku("");
    await refreshProducts();
    setTimeout(() => scanRef.current?.focus(), 200);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2 space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>POS Billing</CardTitle>
            <CardDescription>Scan SKU / Barcode, add items, and print invoice (warehouse-based stock)</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Scan SKU / Barcode</Label>
                <Input
                  ref={scanRef}
                  placeholder="Scan or type SKU and press Enter"
                  value={scanSku}
                  onChange={(e) => setScanSku(e.target.value)}
                  onKeyDown={async (e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      const val = scanSku;
                      setScanSku("");
                      await addBySku(val);
                    }
                  }}
                />
                <p className="text-xs text-muted-foreground">Barcode scanners usually paste SKU and hit Enter automatically.</p>
              </div>

              <div className="space-y-2">
                <Label>Search products</Label>
                <div className="flex gap-2">
                  <Input placeholder="Search by name/SKU" value={q} onChange={(e) => setQ(e.target.value)} />
                  <Button variant="secondary" onClick={refreshProducts}>
                    Search
                  </Button>
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {products.slice(0, 10).map((p) => (
                <button
                  key={p._id}
                  onClick={() => addToCart(p)}
                  className="text-left rounded-2xl border p-4 hover:bg-muted transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-medium">{p.name}</div>
                      <div className="text-xs text-muted-foreground">{p.sku}</div>
                    </div>
                    <Badge variant="outline">{money(p.unitPrice)}</Badge>
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground">WH1: {p.stocks?.wh1 ?? 0} • WH2: {p.stocks?.wh2 ?? 0}</div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Cart</CardTitle>
            <CardDescription>{cart.length ? "Ready to checkout" : "Add items to start"}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              {cart.map((l) => (
                <div key={l.product._id} className="rounded-2xl border p-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-medium">{l.product.name}</div>
                      <div className="text-xs text-muted-foreground">{l.product.sku}</div>
                    </div>
                    <Badge variant="outline">{money(l.product.unitPrice)}</Badge>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div>
                      <Label>Qty</Label>
                      <Input
                        type="number"
                        min={1}
                        value={l.quantity}
                        onChange={(e) =>
                          setCart((prev) =>
                            prev.map((x) => (x.product._id === l.product._id ? { ...x, quantity: Math.max(1, Number(e.target.value)) } : x))
                          )
                        }
                      />
                    </div>
                    <div>
                      <Label>Warehouse</Label>
                      <select
                        className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
                        value={l.warehouse}
                        onChange={(e) =>
                          setCart((prev) =>
                            prev.map((x) => (x.product._id === l.product._id ? { ...x, warehouse: e.target.value as any } : x))
                          )
                        }
                      >
                        <option value="WH1">WH1</option>
                        <option value="WH2">WH2</option>
                      </select>
                    </div>
                  </div>

                  <div className="mt-2 text-xs text-muted-foreground">Line: {money(l.product.unitPrice * l.quantity)}</div>

                  <Button className="mt-3" variant="outline" size="sm" onClick={() => setCart((prev) => prev.filter((x) => x.product._id !== l.product._id))}>
                    Remove
                  </Button>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <Label>Customer (optional)</Label>
              <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-2">
                <Label>Discount</Label>
                <Input type="number" min={0} value={discount} onChange={(e) => setDiscount(Math.max(0, Number(e.target.value)))} />
              </div>
              <div className="space-y-2">
                <Label>Tax</Label>
                <Input type="number" min={0} value={tax} onChange={(e) => setTax(Math.max(0, Number(e.target.value)))} />
              </div>
            </div>

            <div className="rounded-2xl bg-muted p-4">
              <div className="flex justify-between text-sm">
                <span>Sub total</span>
                <span>{money(totals.sub)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Total</span>
                <span className="font-semibold">{money(totals.total)}</span>
              </div>
            </div>

            <Button className="w-full" disabled={!cart.length} onClick={checkout}>
              Checkout
            </Button>
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={invoiceOpen}
        onOpenChange={setInvoiceOpen}
        title={lastSale ? `Invoice — ${lastSale.billNo}` : "Invoice"}
        description={lastSale ? new Date(lastSale.createdAt).toLocaleString() : undefined}
        footer={
          lastSale ? (
            <>
              <Button variant="outline" onClick={() => setInvoiceOpen(false)}>
                Close
              </Button>
              <Button onClick={() => printInvoice(lastSale)}>Print</Button>
            </>
          ) : null
        }
      >
        {!lastSale ? (
          <div className="text-sm text-muted-foreground">No sale found.</div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-semibold">FutureTech Inventory Management</div>
                <div className="text-xs text-muted-foreground">POS Invoice Preview</div>
              </div>
              <div className="text-right text-xs">
                <div><span className="text-muted-foreground">Customer:</span> {lastSale.customerName || "Walk-in"}</div>
                <div><span className="text-muted-foreground">Payment:</span> {lastSale.paymentMethod}</div>
              </div>
            </div>

            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted-foreground border-b">
                    <th className="py-2 pr-3">SKU</th>
                    <th className="py-2 pr-3">Item</th>
                    <th className="py-2 pr-3">WH</th>
                    <th className="py-2 pr-3 text-right">Qty</th>
                    <th className="py-2 pr-3 text-right">Price</th>
                    <th className="py-2 pr-0 text-right">Line</th>
                  </tr>
                </thead>
                <tbody>
                  {lastSale.items.map((i, idx) => (
                    <tr key={idx} className="border-b">
                      <td className="py-2 pr-3 whitespace-nowrap">{i.skuSnapshot}</td>
                      <td className="py-2 pr-3">{i.nameSnapshot}</td>
                      <td className="py-2 pr-3">{i.warehouse}</td>
                      <td className="py-2 pr-3 text-right">{i.quantity}</td>
                      <td className="py-2 pr-3 text-right">{money(i.unitPrice)}</td>
                      <td className="py-2 pr-0 text-right">{money(i.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-2xl bg-muted p-4">
              <div className="flex justify-between text-sm"><span>Sub total</span><span>{money(lastSale.subTotal)}</span></div>
              <div className="flex justify-between text-sm"><span>Discount</span><span>{money(lastSale.discount)}</span></div>
              <div className="flex justify-between text-sm"><span>Tax</span><span>{money(lastSale.tax)}</span></div>
              <div className="flex justify-between text-sm font-semibold"><span>Total</span><span>{money(lastSale.total)}</span></div>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
