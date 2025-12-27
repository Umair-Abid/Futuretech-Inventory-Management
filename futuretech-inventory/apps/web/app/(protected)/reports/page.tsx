"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function ReportsPage() {
  const [from, setFrom] = useState<string>(() => new Date(Date.now() - 1000 * 60 * 60 * 24 * 30).toISOString().slice(0, 10));
  const [to, setTo] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [sales, setSales] = useState<any[]>([]);
  const [inventory, setInventory] = useState<any[]>([]);
  const [totals, setTotals] = useState<any>(null);
  const [invSummary, setInvSummary] = useState<any>(null);

  const load = async () => {
    const [s, i] = await Promise.all([
      api.client.get("/reports/sales", { params: { from, to } }),
      api.client.get("/reports/inventory", { params: { from, to } }),
    ]);
    setSales(s.data.sales);
    setTotals(s.data.totals);
    setInventory(i.data.movements);
    setInvSummary(i.data.summary);
  };

  useEffect(() => {
    load().catch((e) => alert(e?.response?.data?.message ?? "Failed"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Reports</h1>
        <p className="text-sm text-muted-foreground">Sales + inventory movement reports by date range</p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Date range</CardTitle>
            <CardDescription>Choose period</CardDescription>
          </div>
          <div className="flex flex-wrap gap-2 items-end">
            <div>
              <div className="text-xs text-muted-foreground mb-1">From</div>
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1">To</div>
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
            <Button variant="secondary" onClick={load}>
              Apply
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                const base = process.env.NEXT_PUBLIC_API_URL || "";
                window.open(`${base}/reports/sales.csv?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, "_blank");
              }}
            >
              Export Sales CSV
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                const base = process.env.NEXT_PUBLIC_API_URL || "";
                window.open(`${base}/reports/inventory.csv?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, "_blank");
              }}
            >
              Export Inventory CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-4">
            <Stat label="Bills" value={totals?.count ?? 0} />
            <Stat label="Revenue" value={`$${Math.round(totals?.revenue ?? 0)}`} />
            <Stat label="Discount" value={`$${Math.round(totals?.discount ?? 0)}`} />
            <Stat label="Tax" value={`$${Math.round(totals?.tax ?? 0)}`} />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Sales</CardTitle>
            <CardDescription>Latest sales in the range</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted-foreground border-b">
                    <th className="py-3 pr-4">Bill</th>
                    <th className="py-3 pr-4">Date</th>
                    <th className="py-3 pr-4">Total</th>
                    <th className="py-3 pr-4">Items</th>
                  </tr>
                </thead>
                <tbody>
                  {sales.slice(0, 50).map((s) => (
                    <tr key={s._id} className="border-b">
                      <td className="py-3 pr-4 font-medium">{s.billNo}</td>
                      <td className="py-3 pr-4">{new Date(s.createdAt).toLocaleString()}</td>
                      <td className="py-3 pr-4">${Math.round(s.total)}</td>
                      <td className="py-3 pr-4">{s.items?.length ?? 0}</td>
                    </tr>
                  ))}
                  {!sales.length && (
                    <tr>
                      <td colSpan={4} className="py-6 text-muted-foreground">
                        No sales in this range.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Inventory movements</CardTitle>
            <CardDescription>
              <span className="mr-2">IN:</span>
              <Badge className="mr-2">{invSummary?.in ?? 0}</Badge>
              <span className="mr-2">OUT:</span>
              <Badge className="mr-2">{invSummary?.out ?? 0}</Badge>
              <span className="mr-2">TRANSFER:</span>
              <Badge>{invSummary?.transfer ?? 0}</Badge>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted-foreground border-b">
                    <th className="py-3 pr-4">Type</th>
                    <th className="py-3 pr-4">Product</th>
                    <th className="py-3 pr-4">Qty</th>
                    <th className="py-3 pr-4">Warehouses</th>
                  </tr>
                </thead>
                <tbody>
                  {inventory.slice(0, 50).map((m) => (
                    <tr key={m._id} className="border-b">
                      <td className="py-3 pr-4">{m.type}</td>
                      <td className="py-3 pr-4">
                        <div className="font-medium">{m.productId?.name ?? "—"}</div>
                        <div className="text-xs text-muted-foreground">{m.productId?.sku ?? ""}</div>
                      </td>
                      <td className="py-3 pr-4">{m.quantity}</td>
                      <td className="py-3 pr-4">
                        {m.fromWarehouse ? `${m.fromWarehouse} → ` : ""}{m.toWarehouse ?? m.fromWarehouse ?? "—"}
                      </td>
                    </tr>
                  ))}
                  {!inventory.length && (
                    <tr>
                      <td colSpan={4} className="py-6 text-muted-foreground">
                        No movements in this range.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: any }) {
  return (
    <div className="rounded-2xl border p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-xl font-semibold">{value}</div>
    </div>
  );
}
