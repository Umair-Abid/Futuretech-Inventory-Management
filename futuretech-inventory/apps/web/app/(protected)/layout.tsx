"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/shell/sidebar";
import { Topbar } from "@/components/shell/topbar";
import { useAuth } from "@/components/providers/auth-provider";

export default function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const { token, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!token) router.replace("/login");
  }, [token, loading, router]);

  if (!token) return null;

  return (
    <div className="min-h-screen">
      <div className="hidden md:flex fixed inset-y-0 left-0">
        <Sidebar />
      </div>
      <div className="md:pl-72">
        <Topbar />
        <main className="p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
