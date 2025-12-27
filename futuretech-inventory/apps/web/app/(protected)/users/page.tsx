"use client";

import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/components/providers/auth-provider";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";

type UserRow = {
  _id: string;
  name: string;
  email: string;
  role: "admin" | "staff";
  status: "pending" | "active" | "disabled";
  permissions: string[];
  createdAt: string;
};

const ALL_PERMS = ["dashboard", "products", "pos", "invoices", "reports", "profile", "users", "audit"] as const;
type Perm = (typeof ALL_PERMS)[number];

const ROLE_TEMPLATES: { key: string; label: string; description: string; permissions: Perm[] }[] = [
  {
    key: "manager",
    label: "Manager",
    description: "Dashboard + Products + Sale Invoice + Reports + Profile",
    permissions: ["dashboard", "products", "invoices", "reports", "profile"],
  },
  {
    key: "cashier",
    label: "Cashier",
    description: "Dashboard + POS + Sale Invoice + Profile",
    permissions: ["dashboard", "pos", "invoices", "profile"],
  },
  {
    key: "warehouse",
    label: "Warehouse",
    description: "Dashboard + Products + Sale Invoice + Profile",
    permissions: ["dashboard", "products", "invoices", "profile"],
  },
];

export default function UsersPage() {
  const { user } = useAuth();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [editing, setEditing] = useState<UserRow | null>(null);
  const [editRole, setEditRole] = useState<UserRow["role"]>("staff");
  const [editPerms, setEditPerms] = useState<Perm[]>([]);

  const load = async () => {
    const { data } = await api.client.get("/admin/users");
    setUsers(data.users);
  };

  useEffect(() => {
    load().catch((e) => alert(e?.response?.data?.message ?? "Failed"));
  }, []);

  const isAdmin = user?.role === "admin";

  const startEdit = (u: UserRow) => {
    setEditing(u);
    setEditRole(u.role);
    setEditPerms((u.permissions ?? []).filter((p): p is Perm => (ALL_PERMS as readonly string[]).includes(p)) as Perm[]);
  };

  const applyTemplate = (perms: Perm[]) => {
    setEditPerms(perms);
  };

  const togglePerm = (p: Perm) => {
    setEditPerms((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  };

  const savePermissions = async () => {
    if (!editing) return;
    await api.client.patch(`/admin/users/${editing._id}/permissions`, {
      permissions: editPerms,
      role: editRole,
    });
    setEditing(null);
    await load();
  };

  const setStatus = async (id: string, status: UserRow["status"]) => {
    await api.client.patch(`/admin/users/${id}/status`, { status });
    await load();
  };

  const counts = useMemo(() => {
    return users.reduce(
      (acc, u) => {
        acc.total += 1;
        acc.pending += u.status === "pending" ? 1 : 0;
        acc.active += u.status === "active" ? 1 : 0;
        acc.disabled += u.status === "disabled" ? 1 : 0;
        return acc;
      },
      { total: 0, pending: 0, active: 0, disabled: 0 }
    );
  }, [users]);

  if (!isAdmin) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>User Management</CardTitle>
          <CardDescription>You don’t have access to this page.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">User Management</h1>
        <p className="text-sm text-muted-foreground">Approve new members, assign roles, and control feature access</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Total</div>
            <div className="text-2xl font-semibold">{counts.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Pending</div>
            <div className="text-2xl font-semibold">{counts.pending}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Active</div>
            <div className="text-2xl font-semibold">{counts.active}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Disabled</div>
            <div className="text-2xl font-semibold">{counts.disabled}</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Members</CardTitle>
          <CardDescription>{users.length} users</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted-foreground border-b">
                  <th className="py-3 pr-4">User</th>
                  <th className="py-3 pr-4">Role</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 pr-4">Permissions</th>
                  <th className="py-3 pr-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u._id} className="border-b">
                    <td className="py-3 pr-4">
                      <div className="font-medium">{u.name}</div>
                      <div className="text-xs text-muted-foreground">{u.email}</div>
                    </td>
                    <td className="py-3 pr-4">
                      <Badge variant="outline">{u.role}</Badge>
                    </td>
                    <td className="py-3 pr-4">
                      <Badge>{u.status}</Badge>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex flex-wrap gap-1">
                        {(u.permissions ?? []).slice(0, 6).map((p) => (
                          <Badge key={p} variant="outline">
                            {p}
                          </Badge>
                        ))}
                        {(u.permissions?.length ?? 0) > 6 && <span className="text-xs text-muted-foreground">+more</span>}
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex flex-wrap gap-2">
                        {u.role === "admin" ? (
                          <Badge variant="outline">Admin (protected)</Badge>
                        ) : (
                          <>
                            <Button size="sm" variant="secondary" onClick={() => setStatus(u._id, "active")}>Approve</Button>
                            <Button size="sm" variant="outline" onClick={() => setStatus(u._id, "disabled")}>Disable</Button>
                            <Button size="sm" variant="outline" onClick={() => setStatus(u._id, "pending")}>Set Pending</Button>
                            <Button size="sm" variant="outline" onClick={() => startEdit(u)}>Role & Permissions</Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {!users.length && (
                  <tr>
                    <td colSpan={5} className="py-6 text-muted-foreground">
                      No users found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={!!editing}
        onOpenChange={(o) => {
          if (!o) setEditing(null);
        }}
        title={editing ? `Edit access — ${editing.name}` : "Edit access"}
        description={editing ? editing.email : undefined}
        footer={
          <>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={savePermissions}>Save</Button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="space-y-2">
            <div className="text-sm font-medium">Role</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                className={`rounded-2xl border p-3 text-left transition-colors ${editRole === "staff" ? "bg-muted" : "hover:bg-muted"}`}
                onClick={() => setEditRole("staff")}
                type="button"
              >
                <div className="font-medium">Staff</div>
                <div className="text-xs text-muted-foreground">Permissions-based access</div>
              </button>
              <button
                className={`rounded-2xl border p-3 text-left transition-colors ${editRole === "admin" ? "bg-muted" : "hover:bg-muted"}`}
                onClick={() => setEditRole("admin")}
                type="button"
              >
                <div className="font-medium">Admin</div>
                <div className="text-xs text-muted-foreground">Full access (bypasses permissions)</div>
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-sm font-medium">Role templates</div>
            <div className="grid gap-2 sm:grid-cols-3">
              {ROLE_TEMPLATES.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => applyTemplate(t.permissions)}
                  className="rounded-2xl border p-3 text-left hover:bg-muted transition-colors"
                >
                  <div className="font-medium">{t.label}</div>
                  <div className="text-xs text-muted-foreground">{t.description}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-sm font-medium">Feature permissions</div>
            <div className="grid gap-2 sm:grid-cols-2">
              {ALL_PERMS.map((p) => (
                <label key={p} className="flex items-center gap-3 rounded-2xl border p-3">
                  <Checkbox checked={editPerms.includes(p)} onCheckedChange={() => togglePerm(p)} />
                  <div>
                    <div className="font-medium capitalize">{p}</div>
                    <div className="text-xs text-muted-foreground">Allow access to {p} section</div>
                  </div>
                </label>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Tip: If you set role to <span className="font-medium">Admin</span>, permissions are ignored.
            </p>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
