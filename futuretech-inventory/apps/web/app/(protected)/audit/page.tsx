"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/components/providers/auth-provider";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

type LogRow = {
  _id: string;
  action: string;
  entityType: string;
  entityId?: string;
  actorEmail?: string;
  actorName?: string;
  ip?: string;
  createdAt: string;
  meta?: Record<string, any>;
};

export default function AuditPage() {
  const { user } = useAuth();
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [from, setFrom] = useState<string>(new Date(Date.now() - 1000 * 60 * 60 * 24 * 7).toISOString().slice(0, 10));
  const [to, setTo] = useState<string>(new Date().toISOString().slice(0, 10));
  const [q, setQ] = useState<string>("");
  const [loading, setLoading] = useState(false);

  const canView = user?.role === "admin" || (user?.permissions ?? []).includes("audit");

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.client.get("/admin/audit", { params: { from, to, q } });
      setLogs(data.logs);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!canView) return;
    load().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canView]);

  if (!canView) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Audit Logs</CardTitle>
          <CardDescription>You don’t have access to this page.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const exportCsv = () => {
    const base = process.env.NEXT_PUBLIC_API_URL || "";
    const url = `${base}/admin/audit.csv?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&q=${encodeURIComponent(q)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Audit Logs</h1>
        <p className="text-sm text-muted-foreground">Track important actions (inventory, sales, user approvals, product updates)</p>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <CardTitle>Filters</CardTitle>
            <CardDescription>{loading ? "Loading..." : `${logs.length} results`}</CardDescription>
          </div>
          <div className="grid gap-2 sm:grid-cols-4">
            <div>
              <div className="text-xs text-muted-foreground">From</div>
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">To</div>
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <div className="text-xs text-muted-foreground">Search</div>
              <Input placeholder="action / SKU / bill / user" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={load}>
              Apply
            </Button>
            <Button variant="outline" onClick={exportCsv}>
              Export CSV
            </Button>
          </div>

          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted-foreground border-b">
                  <th className="py-3 pr-4">Time</th>
                  <th className="py-3 pr-4">Action</th>
                  <th className="py-3 pr-4">Entity</th>
                  <th className="py-3 pr-4">Actor</th>
                  <th className="py-3 pr-4">Meta</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l._id} className="border-b">
                    <td className="py-3 pr-4 whitespace-nowrap">{new Date(l.createdAt).toLocaleString()}</td>
                    <td className="py-3 pr-4">
                      <Badge variant="outline">{l.action}</Badge>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="font-medium">{l.entityType}</div>
                      <div className="text-xs text-muted-foreground">{l.entityId ?? "-"}</div>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="font-medium">{l.actorName ?? "-"}</div>
                      <div className="text-xs text-muted-foreground">{l.actorEmail ?? ""}</div>
                    </td>
                    <td className="py-3 pr-4 max-w-[420px]">
                      <div className="text-xs text-muted-foreground break-words">
                        {l.meta ? JSON.stringify(l.meta) : "-"}
                      </div>
                    </td>
                  </tr>
                ))}
                {!logs.length && (
                  <tr>
                    <td colSpan={5} className="py-6 text-muted-foreground">
                      No logs found.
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
