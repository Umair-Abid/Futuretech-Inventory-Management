"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/components/providers/auth-provider";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function ProfilePage() {
  const { user, refreshMe } = useAuth();
  const [name, setName] = useState(user?.name ?? "");

  useEffect(() => setName(user?.name ?? ""), [user?.name]);

  const save = async () => {
    await api.client.patch("/me", { name });
    await refreshMe();
    alert("Profile updated");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Profile</h1>
        <p className="text-sm text-muted-foreground">Your account details</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
          <CardDescription>
            <Badge variant="outline" className="mr-2">{user?.role}</Badge>
            <Badge variant="outline">{user?.email}</Badge>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 max-w-xl">
          <div className="space-y-2">
            <Label>Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <Button onClick={save}>Save</Button>

          <div className="pt-2">
            <div className="text-xs text-muted-foreground mb-1">Permissions</div>
            <div className="flex flex-wrap gap-2">
              {(user?.permissions ?? []).map((p) => (
                <Badge key={p}>{p}</Badge>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
