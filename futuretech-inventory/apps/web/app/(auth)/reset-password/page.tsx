"use client";

import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { api } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

const schema = z.object({
  newPassword: z.string().min(8),
});

type FormValues = z.infer<typeof schema>;

export default function ResetPasswordPage() {
  const sp = useSearchParams();
  const router = useRouter();
  const email = sp.get("email") || "";
  const token = sp.get("token") || "";

  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { newPassword: "" } });

  const onSubmit = async (values: FormValues) => {
    await api.client.post("/auth/reset-password", { email, token, newPassword: values.newPassword });
    alert("Password reset successful. Please login.");
    router.replace("/login");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Reset password</CardTitle>
        <CardDescription>Set a new password for {email || "your account"}</CardDescription>
      </CardHeader>
      <CardContent>
        {!email || !token ? (
          <p className="text-sm text-destructive">Missing token. Please use the link from your email.</p>
        ) : (
          <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
            <div className="space-y-2">
              <Label>New password</Label>
              <Input type="password" placeholder="Min 8 characters" {...form.register("newPassword")} />
            </div>
            <Button className="w-full" type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? "Updating..." : "Update password"}
            </Button>
          </form>
        )}

        <div className="mt-4 text-sm text-muted-foreground">
          Back to{" "}
          <Link className="hover:underline" href="/login">
            login
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
