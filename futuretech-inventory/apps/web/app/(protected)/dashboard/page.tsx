"use client";

import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip } from "recharts";

type Sale = { _id: string; createdAt: string; total: number };

export default function DashboardPage() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [counts, setCounts] = useState({ products: 0, low: 0, out: 0, revenue30: 0, bills30: 0 });

  useEffect(() => {
    const run = async () => {
      const [p, low, out, rep] = await Promise.all([
        api.client.get("/products"),
        api.client.get("/products/low"),
        api.client.get("/products/out"),
        api.client.get("/reports/sales"),
      ]);

      const repData = rep.data;
      setCounts({
        products: p.data.products.length,
        low: low.data.products.length,
        out: out.data.products.length,
        revenue30: Math.round(repData.totals.revenue ?? 0),
        bills30: repData.totals.count ?? 0,
      });

      setSales(repData.sales ?? []);
    };
    run().catch((e) => alert(e?.response?.data?.message ?? "Failed to load dashboard"));
  }, []);

  const chartData = useMemo(() => {
    // group by day
    const map = new Map<string, number>();
    for (const s of sales) {
      const day = new Date(s.createdAt).toISOString().slice(0, 10);
      map.set(day, (map.get(day) ?? 0) + (s.total ?? 0));
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-14)
      .map(([date, total]) => ({ date: date.slice(5), total: Math.round(total) }));
  }, [sales]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <p className="text-sm text-muted-foreground">Quick overview of sales and inventory health</p>
        </div>
        <Badge variant="outline">Warehouses: WH1 + WH2</Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi title="Products" value={counts.products} hint="Active items" />
        <Kpi title="Low inventory" value={counts.low} hint="Below threshold" />
        <Kpi title="Out of stock" value={counts.out} hint="Need restock" />
        <Kpi title="Revenue (30d)" value={`$${counts.revenue30}`} hint={`${counts.bills30} bills`} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Sales trend</CardTitle>
          <CardDescription>Last 14 days (total sales per day)</CardDescription>
        </CardHeader>
        <CardContent className="h-[320px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Line type="monotone" dataKey="total" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}

function Kpi({ title, value, hint }: { title: string; value: any; hint: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-semibold">{value}</div>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}
