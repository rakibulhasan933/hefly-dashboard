"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Boxes,
  ChevronDown,
  FolderTree,
  Images,
  KeyRound,
  LayoutDashboard,
  Loader2,
  LogOut,
  Megaphone,
  Menu,
  MessageSquareQuote,
  Package,
  RotateCcw,
  Search,
  Settings,
  ShoppingCart,
  Sparkles,
  TicketPercent,
  Users,
} from "lucide-react";
import { useAdminAuth } from "@/components/admin/admin-auth-provider";
import {
  AdminCommandProvider,
  useAdminCommand,
} from "@/components/admin/admin-command-context";
import { AiCopilotDrawer } from "@/components/admin/ai-copilot-drawer";
import { SecurityPasswordCard } from "@/components/admin/security-password-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
    <nav aria-label="Admin navigation" className="flex flex-col gap-1 p-3">
      {allowed.map((item) => {
        const Icon = item.icon;
        const active = isNavActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex min-h-10 items-center gap-3 rounded-xl px-3.5 text-[13px] font-semibold transition-all",
              active
                ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm shadow-indigo-600/20"
                : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900",
            )}
          >
            <Icon
              className={cn(
                "size-4 shrink-0",
                active ? "text-white" : "text-slate-400",
              )}
              strokeWidth={2}
            />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function AdminShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAdminAuth();
  const { openCopilot } = useAdminCommand();
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const [loggingOut, setLoggingOut] = React.useState(false);
  const [globalQuery, setGlobalQuery] = React.useState("");
  const [profileMenuOpen, setProfileMenuOpen] = React.useState(false);
  const [staffPwDialogOpen, setStaffPwDialogOpen] = React.useState(false);
  const profileMenuRef = React.useRef<HTMLDivElement | null>(null);

  const isPublicAuthRoute =
    pathname === "/login" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password";

  React.useEffect(() => {
    if (!profileMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(e.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [profileMenuOpen]);

  React.useEffect(() => {
    if (loading || isPublicAuthRoute) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (user.role === "staff" && !pathname.startsWith("/orders")) {
      router.replace("/orders");
    }
  }, [loading, isPublicAuthRoute, user, pathname, router]);

  if (isPublicAuthRoute) {
    return <>{children}</>;
  }

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
        <div className="flex items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 text-sm font-semibold text-slate-700 shadow-sm">
          <Loader2 className="size-4 animate-spin text-indigo-600" strokeWidth={2} />
          <span>Loading HeFly Command Center...</span>
        </div>
      </div>
    );
  }

  if (user.role === "staff" && !pathname.startsWith("/orders")) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 text-center shadow-sm space-y-3">
          <p className="text-sm font-bold text-slate-900">Orders Access Only</p>
          <p className="text-xs text-slate-500">
            Your staff role has access to order management only.
          </p>
          <Button nativeButton={false} render={<Link href="/orders" />}>
            Go to Orders
          </Button>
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

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalQuery.trim();
    if (!q) return;
    router.push(`/orders?q=${encodeURIComponent(q)}`);
  };

  const canUseAiAndAnalytics = user.role !== "staff";

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {/* Desktop sidebar (sticky full viewport height) */}
      <aside className="no-print hidden lg:sticky lg:top-0 lg:z-30 lg:flex lg:h-screen lg:w-64 lg:flex-col lg:shrink-0 lg:self-start border-r border-slate-200/80 bg-white">
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-4">
          <Link
            href={user.role === "staff" ? "/orders" : "/"}
            className="flex items-center gap-2.5"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-sm font-black text-white shadow-sm">
              H
            </span>
            <div className="leading-tight">
              <span className="block text-sm font-extrabold tracking-tight text-slate-900">
                HeFly
              </span>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Command Center
              </span>
            </div>
          </Link>
          <Badge variant="secondary" className="capitalize text-[10px]">
            {user.role}
          </Badge>
        </div>

        <div className="flex-1 overflow-y-auto">
          <SidebarNav role={user.role} pathname={pathname} />
        </div>

        <div className="border-t border-slate-100 p-3.5 space-y-2 bg-slate-50/50">
          <div className="min-w-0 px-1">
            <p className="truncate text-xs font-bold text-slate-900">{user.name}</p>
            <p className="truncate text-[11px] text-slate-500">
              {user.email}
            </p>
          </div>
          {user.role === "staff" ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setStaffPwDialogOpen(true)}
              className="w-full"
            >
              <KeyRound className="size-3.5" strokeWidth={1.9} />
              <span>Change Password</span>
            </Button>
          ) : (
            <Button
              nativeButton={false}
              render={<Link href="/settings?tab=security" />}
              variant="outline"
              size="sm"
              className="w-full"
            >
              <KeyRound className="size-3.5" strokeWidth={1.9} />
              <span>Change Password</span>
            </Button>
          )}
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
        <header className="no-print sticky top-0 z-30 flex min-h-16 flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-white/90 backdrop-blur-md px-3 py-2 sm:px-6">
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
              <SheetTrigger
                render={
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Open navigation"
                    className="lg:hidden shrink-0"
                  >
                    <Menu className="size-4" strokeWidth={1.9} />
                  </Button>
                }
              />
              <SheetContent side="left" className="p-0">
                <SheetHeader className="bg-gradient-to-r from-indigo-600 to-violet-600 text-white border-b-0">
                  <SheetTitle className="text-white font-extrabold">
                    HeFly Command Center
                  </SheetTitle>
                </SheetHeader>
                <div className="flex-1 overflow-y-auto">
                  <SidebarNav
                    role={user.role}
                    pathname={pathname}
                    onNavigate={() => setMobileNavOpen(false)}
                  />
                </div>
                <div className="border-t border-slate-200 p-4 space-y-2 bg-slate-50">
                  <p className="text-xs font-bold text-slate-900">{user.name}</p>
                  {user.role === "staff" ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setMobileNavOpen(false);
                        setStaffPwDialogOpen(true);
                      }}
                      className="w-full"
                    >
                      <KeyRound className="size-3.5" strokeWidth={1.9} />
                      <span>Change Password</span>
                    </Button>
                  ) : (
                    <Button
                      nativeButton={false}
                      render={
                        <Link
                          href="/settings?tab=security"
                          onClick={() => setMobileNavOpen(false)}
                        />
                      }
                      variant="outline"
                      size="sm"
                      className="w-full"
                    >
                      <KeyRound className="size-3.5" strokeWidth={1.9} />
                      <span>Change Password</span>
                    </Button>
                  )}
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

            {/* Global Search */}
            <form
              onSubmit={handleGlobalSearch}
              className="relative flex-1 max-w-sm hidden sm:block"
            >
              <Search
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 size-4 text-slate-400"
                strokeWidth={1.9}
              />
              <input
                type="search"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Search orders HF-..., phone, customer..."
                aria-label="Global order search"
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/80 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 outline-none transition-colors focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
              />
            </form>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canUseAiAndAnalytics && (
              <Button
                type="button"
                size="sm"
                onClick={() => openCopilot()}
                className="bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm shadow-indigo-600/20 hover:from-indigo-700 hover:to-violet-700"
              >
                <Sparkles className="size-3.5" strokeWidth={2} />
                <span>Ask HeFly AI</span>
              </Button>
            )}

            <div ref={profileMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100"
              >
                <span className="hidden sm:inline max-w-[120px] truncate">
                  {user.name}
                </span>
                <Badge variant="secondary" className="capitalize text-[10px]">
                  {user.role}
                </Badge>
                <ChevronDown className="size-3.5 text-slate-400" strokeWidth={2} />
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg z-50"
                >
                  <div className="border-b border-slate-100 px-2.5 py-2 mb-1">
                    <p className="truncate text-xs font-bold text-slate-900">
                      {user.name}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {user.email}
                    </p>
                  </div>
                  {user.role === "staff" ? (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        setStaffPwDialogOpen(true);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <KeyRound className="size-3.5 text-slate-500" />
                      <span>Change Password</span>
                    </button>
                  ) : (
                    <Link
                      href="/settings?tab=security"
                      role="menuitem"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <KeyRound className="size-3.5 text-slate-500" />
                      <span>Change Password</span>
                    </Link>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={loggingOut}
                    onClick={() => {
                      setProfileMenuOpen(false);
                      void handleLogout();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    <LogOut className="size-3.5" />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-3.5 sm:p-6 max-w-[1520px] w-full mx-auto">
          <React.ViewTransition default="none" update="auto">
            {children}
          </React.ViewTransition>
        </main>
      </div>

      <Dialog open={staffPwDialogOpen} onOpenChange={setStaffPwDialogOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Change Password</DialogTitle>
            <DialogDescription>
              Keep your account secure by rotating your admin password.
            </DialogDescription>
          </DialogHeader>
          <SecurityPasswordCard
            compact
            onSuccess={() => setStaffPwDialogOpen(false)}
          />
        </DialogContent>
      </Dialog>

      {canUseAiAndAnalytics && <AiCopilotDrawer />}
    </div>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <AdminCommandProvider>
      <AdminShellInner>{children}</AdminShellInner>
    </AdminCommandProvider>
  );
}
