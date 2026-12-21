"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Boxes,
  FolderTree,
  Images,
  LayoutDashboard,
  Loader2,
  LogOut,
  Megaphone,
  Menu,
  MessageSquareQuote,
  Package,
  RotateCcw,
  Settings,
  ShoppingCart,
  TicketPercent,
  Users,
} from "lucide-react";
import { useAdminAuth } from "@/components/admin/admin-auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { AdminRole } from "@/lib/contracts";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: AdminRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Dashboard",
    icon: LayoutDashboard,
    roles: ["owner", "manager"],
  },
  {
    href: "/orders",
    label: "Orders",
    icon: ShoppingCart,
    roles: ["owner", "manager", "staff"],
  },
  {
    href: "/products",
    label: "Products",
    icon: Package,
    roles: ["owner", "manager"],
  },
  {
    href: "/categories",
    label: "Categories",
    icon: FolderTree,
    roles: ["owner", "manager"],
  },
  {
    href: "/inventory",
    label: "Inventory",
    icon: Boxes,
    roles: ["owner", "manager"],
  },
  {
    href: "/customers",
    label: "Customers",
    icon: Users,
    roles: ["owner", "manager"],
  },
  {
    href: "/reviews",
    label: "Reviews",
    icon: MessageSquareQuote,
    roles: ["owner", "manager"],
  },
  {
    href: "/returns",
    label: "Returns",
    icon: RotateCcw,
    roles: ["owner", "manager"],
  },
  {
    href: "/coupons",
    label: "Coupons",
    icon: TicketPercent,
    roles: ["owner", "manager"],
  },
  {
    href: "/reports",
    label: "Reports",
    icon: BarChart3,
    roles: ["owner", "manager"],
  },
  {
    href: "/content",
    label: "Content",
    icon: Images,
    roles: ["owner", "manager"],
  },
  {
    href: "/marketing",
    label: "Marketing",
    icon: Megaphone,
    roles: ["owner", "manager"],
  },
  {
    href: "/settings",
    label: "Settings",
    icon: Settings,
    roles: ["owner", "manager"],
  },
];

function isNavActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarNav({
  role,
  pathname,
  onNavigate,
}: {
  role: AdminRole;
  pathname: string;
  onNavigate?: () => void;
}) {
  const allowed = NAV_ITEMS.filter((item) => item.roles.includes(role));

  return (
    <nav aria-label="Admin navigation" className="flex flex-col">
      {allowed.map((item) => {
        const Icon = item.icon;
        const active = isNavActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex min-h-11 items-center gap-3 border-b border-border px-4 text-xs font-bold uppercase tracking-wider transition-colors",
              active
                ? "bg-primary text-primary-foreground"
                : "bg-white text-foreground hover:bg-muted",
            )}
          >
            <Icon className="size-4 shrink-0" strokeWidth={1.9} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAdminAuth();
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const [loggingOut, setLoggingOut] = React.useState(false);

  const isLoginRoute = pathname === "/login";

  React.useEffect(() => {
    if (loading || isLoginRoute) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (user.role === "staff" && !pathname.startsWith("/orders")) {
      router.replace("/orders");
    }
  }, [loading, isLoginRoute, user, pathname, router]);

  if (isLoginRoute) {
    return <>{children}</>;
  }

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="flex items-center gap-2 border border-border bg-white px-5 py-4 text-sm font-semibold">
          <Loader2 className="size-4 animate-spin" strokeWidth={2} />
          <span>Loading Hefly Admin...</span>
        </div>
      </div>
    );
  }

  if (user.role === "staff" && !pathname.startsWith("/orders")) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="border border-border bg-white p-6 text-center space-y-3">
          <p className="text-sm font-bold uppercase">Orders Access Only</p>
          <p className="text-xs text-muted-foreground">
            Your staff role has access to order management only.
          </p>
          <Button render={<Link href="/orders" />}>Go to Orders</Button>
        </div>
      </div>
    );
  }

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="no-print hidden lg:flex lg:w-60 lg:flex-col lg:shrink-0 border-r border-border bg-white">
        <div className="flex h-14 items-center justify-between border-b border-border bg-primary px-4 text-primary-foreground">
          <Link
            href={user.role === "staff" ? "/orders" : "/"}
            className="text-base font-black tracking-tight uppercase"
          >
            Hefly Admin
          </Link>
          <Badge variant="outline" className="text-[10px]">
            {user.role}
          </Badge>
        </div>

        <div className="flex-1 overflow-y-auto">
          <SidebarNav role={user.role} pathname={pathname} />
        </div>

        <div className="border-t border-border p-4 space-y-2 bg-white">
          <div className="min-w-0">
            <p className="truncate text-xs font-bold">{user.name}</p>
            <p className="truncate text-[11px] text-muted-foreground">
              {user.email}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loggingOut}
            onClick={handleLogout}
            className="w-full"
          >
            {loggingOut ? (
              <Loader2 className="size-3.5 animate-spin" strokeWidth={2} />
            ) : (
              <LogOut className="size-3.5" strokeWidth={1.9} />
            )}
            <span>Logout</span>
          </Button>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top bar */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-white px-3 sm:px-6">
          <div className="flex items-center gap-2">
            <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
              <SheetTrigger
                render={
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Open navigation"
                    className="lg:hidden"
                  >
                    <Menu className="size-4" strokeWidth={1.9} />
                  </Button>
                }
              />
              <SheetContent side="left" className="p-0">
                <SheetHeader className="bg-primary text-primary-foreground">
                  <SheetTitle className="text-primary-foreground">
                    Hefly Admin
                  </SheetTitle>
                </SheetHeader>
                <div className="flex-1 overflow-y-auto">
                  <SidebarNav
                    role={user.role}
                    pathname={pathname}
                    onNavigate={() => setMobileNavOpen(false)}
                  />
                </div>
                <div className="border-t border-border p-4 space-y-2">
                  <p className="text-xs font-bold">{user.name}</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={loggingOut}
                    onClick={handleLogout}
                    className="w-full"
                  >
                    <LogOut className="size-3.5" strokeWidth={1.9} />
                    <span>Logout</span>
                  </Button>
                </div>
              </SheetContent>
            </Sheet>

            <span className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
              Operations Console
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline text-xs font-semibold">
              {user.name}
            </span>
            <Badge variant="secondary">{user.role}</Badge>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={loggingOut}
              onClick={handleLogout}
              className="lg:hidden"
            >
              <LogOut className="size-4" strokeWidth={1.9} />
            </Button>
          </div>
        </header>

        <main className="flex-1 p-3 sm:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
