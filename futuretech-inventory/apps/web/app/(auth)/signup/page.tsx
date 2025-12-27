"use client";

import Link from "next/link";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { api } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

const schema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
});

type FormValues = z.infer<typeof schema>;

export default function SignupPage() {
  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { name: "", email: "", password: "" } });

  const onSubmit = async (values: FormValues) => {
    await api.client.post("/auth/signup", values);
    form.reset();
    alert("Signup successful! Your account is pending admin approval.");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create account</CardTitle>
        <CardDescription>Join FutureTech Inventory Management</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
          <div className="space-y-2">
            <Label>Name</Label>
            <Input placeholder="Your name" {...form.register("name")} />
          </div>
          <div className="space-y-2">
            <Label>Email</Label>
            <Input placeholder="you@company.com" {...form.register("email")} />
          </div>
          <div className="space-y-2">
            <Label>Password</Label>
            <Input type="password" placeholder="Min 8 characters" {...form.register("password")} />
          </div>

          <Button className="w-full" type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? "Creating..." : "Sign up"}
          </Button>

          <div className="text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link className="hover:underline" href="/login">
              Login
            </Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
