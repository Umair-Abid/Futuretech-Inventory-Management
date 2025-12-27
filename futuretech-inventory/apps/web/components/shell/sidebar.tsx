"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Package, ShoppingCart, AlertTriangle, XCircle, BarChart3, Users, User, ShieldCheck, ReceiptText } from "lucide-react";
import { cn } from "@/components/lib/utils";
import { useAuth } from "@/components/providers/auth-provider";

type NavItem = { href: string; label: string; icon: any; perm: string };
type NavGroup = { title: string; items: NavItem[] };

const NAV_GROUPS: NavGroup[] = [
  {
    title: "",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, perm: "dashboard" },
      { href: "/reports", label: "Reports", icon: BarChart3, perm: "reports" },
      { href: "/profile", label: "Profile", icon: User, perm: "profile" },
    ],
  },
  {
    title: "Products",
    items: [
      { href: "/products/new", label: "New Product", icon: Package, perm: "products" },
      { href: "/products", label: "Inventory List", icon: Package, perm: "products" },
      { href: "/low-inventory", label: "Low Inventory", icon: AlertTriangle, perm: "products" },
      { href: "/out-of-stock", label: "Out of Stock", icon: XCircle, perm: "products" },
    ],
  },
  {
    title: "Sales",
    items: [
      { href: "/pos", label: "POS Billing", icon: ShoppingCart, perm: "pos" },
      { href: "/sale-invoice", label: "Sale Invoice", icon: ReceiptText, perm: "invoices" },
      { href: "/sales/history", label: "Sale History", icon: ReceiptText, perm: "invoices" },
    ],
  },
  {
    title: "Stock",
    items: [
      { href: "/stock/adjustment", label: "Stock Adjustment", icon: ReceiptText, perm: "invoices" },
      { href: "/stock/on-hand", label: "Stock on Hand", icon: Package, perm: "products" },
      { href: "/stock/transfer", label: "Stock Transfer", icon: ReceiptText, perm: "invoices" },
    ],
  },
  {
    title: "Admin",
    items: [
      { href: "/users", label: "User Management", icon: Users, perm: "users" },
      { href: "/audit", label: "Audit Logs", icon: ShieldCheck, perm: "audit" },
    ],
  },
];

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { user } = useAuth();

  const allowed = (perm: string) => user?.role === "admin" || (user?.permissions ?? []).includes(perm);

  return (
    <aside className="h-full w-72 shrink-0 border-r bg-card/60 backdrop-blur supports-[backdrop-filter]:bg-card/50">
      <div className="p-5">
        <div className="flex items-center gap-2">
          <div className="h-10 w-10 rounded-2xl bg-primary text-primary-foreground grid place-items-center font-bold">FT</div>
          <div className="leading-tight">
            <div className="font-semibold">FutureTech</div>
            <div className="text-xs text-muted-foreground">Inventory Management</div>
          </div>
        </div>
      </div>

      <nav className="px-3 pb-4">
        {NAV_GROUPS.map((group) => {
          const visible = group.items.filter((n) => allowed(n.perm));
          if (!visible.length) return null;

          return (
            <div key={group.title} className="mb-4">
              {group.title ? <div className="px-3 pb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">{group.title}</div> : null}
              <div className="space-y-1">
                {visible.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onNavigate}
                      className={cn(
                        "flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors",
                        active ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                      )}
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
