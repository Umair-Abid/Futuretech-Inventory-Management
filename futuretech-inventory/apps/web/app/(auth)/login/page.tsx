"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { api } from "@/lib/api";
import { useAuth } from "@/components/providers/auth-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

type FormValues = z.infer<typeof schema>;

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } });

  const onSubmit = async (values: FormValues) => {
    const { data } = await api.client.post("/auth/login", values);
    login(data.token, data.user);
    router.replace("/dashboard");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>FutureTech Inventory</CardTitle>
        <CardDescription>Login to your dashboard</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
          <div className="space-y-2">
            <Label>Email</Label>
            <Input placeholder="you@company.com" {...form.register("email")} />
            {form.formState.errors.email && <p className="text-sm text-destructive">{form.formState.errors.email.message}</p>}
          </div>
          <div className="space-y-2">
            <Label>Password</Label>
            <Input type="password" placeholder="••••••••" {...form.register("password")} />
            {form.formState.errors.password && (
              <p className="text-sm text-destructive">{form.formState.errors.password.message}</p>
            )}
          </div>

          <Button className="w-full" type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? "Signing in..." : "Login"}
          </Button>

          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <Link className="hover:underline" href="/forgot-password">
              Forgot password?
            </Link>
            <Link className="hover:underline" href="/signup">
              Create account
            </Link>
          </div>

          <p className="text-xs text-muted-foreground">
            New accounts require admin approval before you can login.
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
