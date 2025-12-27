"use client";

import { useEffect, useMemo, useState } from "react";

import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type Invoice = {
  _id: string;
  kind: "sale_invoice" | "stock_in" | "damage" | "stock_transfer";
  invoiceNo: string;
  status: "draft" | "posted";
  warehouseFrom?: "WH1" | "WH2";
  warehouseTo?: "WH1" | "WH2";
  createdAt: string;
};

export default function SalesHistoryPage() {
  const [rows, setRows] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const r = await api.client.get("/invoices");
        setRows(r.data || []);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return rows;
    return rows.filter((r) =>
      [r.invoiceNo, r.kind, r.status, r.warehouseFrom, r.warehouseTo]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(s))
    );
  }, [rows, q]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Sales History</h1>
          <p className="text-sm text-muted-foreground">All invoices and stock movements (draft & posted)</p>
        </div>
        <div className="flex gap-2">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search invoices..." className="w-64" />
          <Button variant="secondary" onClick={() => (window.location.href = "/sale-invoice")}>New invoice</Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Records</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4">Invoice</th>
                    <th className="py-2 pr-4">Type</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">From</th>
                    <th className="py-2 pr-4">To</th>
                    <th className="py-2 pr-4">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr key={r._id} className="border-t">
                      <td className="py-2 pr-4 font-medium">{r.invoiceNo}</td>
                      <td className="py-2 pr-4">{r.kind}</td>
                      <td className="py-2 pr-4">{r.status}</td>
                      <td className="py-2 pr-4">{r.warehouseFrom || "—"}</td>
                      <td className="py-2 pr-4">{r.warehouseTo || "—"}</td>
                      <td className="py-2 pr-4">{new Date(r.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!filtered.length && <p className="mt-3 text-sm text-muted-foreground">No records found.</p>}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
