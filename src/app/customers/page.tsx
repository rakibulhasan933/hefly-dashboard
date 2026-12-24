"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Loader2,
  MapPin,
  Search,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { CustomerAddressesManager } from "@/components/admin/customer-addresses-manager";
import { AdminApiError, adminApiFetch } from "@/lib/api";
import {
  formatBdtPaisa,
  type AdminCustomerRowDto,
  type PaginationMeta,
} from "@/lib/contracts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function CustomersContent() {
  const router = useRouter();
  const sp = useSearchParams();
  const qParam = sp.get("q") || "";
  const pageParam = Math.max(
    1,
    Number.parseInt(sp.get("page") || "1", 10) || 1,
  );

  const [items, setItems] = useState<AdminCustomerRowDto[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState(qParam);
  const [drawerCustomerKey, setDrawerCustomerKey] = useState<string | null>(
    null,
  );

  const pushQuery = useCallback(
    (next: { q?: string; page?: number }) => {
      const qs = new URLSearchParams(sp.toString());
      if (next.q !== undefined) {
        if (next.q.trim()) qs.set("q", next.q.trim());
        else qs.delete("q");
      }
      if (next.page !== undefined) {
        if (next.page > 1) qs.set("page", String(next.page));
        else qs.delete("page");
      }
      const s = qs.toString();
      router.push(s ? `/customers?${s}` : "/customers");
    },
    [router, sp],
  );

  const fetchCustomers = useCallback(async () => {
    const qs = new URLSearchParams();
    qs.set("page", String(pageParam));
    qs.set("limit", "20");
    if (qParam) qs.set("q", qParam);
    return adminApiFetch<{
      items: AdminCustomerRowDto[];
      meta: PaginationMeta;
    }>(`/customers?${qs.toString()}`);
  }, [pageParam, qParam]);

  const reloadCustomers = useCallback(async () => {
    const res = await fetchCustomers();
    setItems(res.items);
    setMeta(res.meta);
  }, [fetchCustomers]);

  useEffect(() => {
    let active = true;
    fetchCustomers()
      .then((res) => {
        if (active) {
          setItems(res.items);
          setMeta(res.meta);
        }
      })
      .catch((err) => {
        if (active) {
          toast.error(
            err instanceof AdminApiError
              ? err.message
              : "Failed to load customers.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchCustomers]);

  const drawerCustomer =
    items.find((c) => c.customerKey === drawerCustomerKey) ?? null;

  const pageRegisteredCount = items.filter((c) => !c.isGuest).length;
  const pageAddressTotal = items.reduce((sum, c) => sum + c.addressCount, 0);
  const pageVipCount = items.filter((c) => c.deliveredCount >= 2).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Directory
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Customers &amp; Addresses
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {meta.total} customer profiles · Registered &amp; guest order
            history with address book
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            pushQuery({ q: searchInput, page: 1 });
          }}
          className="flex w-full sm:w-auto gap-2"
        >
          <div className="relative flex-1 sm:w-72">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-400"
              strokeWidth={1.9}
            />
            <Input
              placeholder="Name, email, phone, or address..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9"
            />
          </div>
          <Button type="submit" variant="outline">
            Search
          </Button>
        </form>
      </div>

      {/* Directory KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Profiles</span>
            <Users className="size-4 text-indigo-600" strokeWidth={2} />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900 tabular-nums">
            {meta.total}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Registered (Page)</span>
            <UserCheck className="size-4 text-emerald-600" strokeWidth={2} />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900 tabular-nums">
            {pageRegisteredCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Active Addresses</span>
            <MapPin className="size-4 text-sky-600" strokeWidth={2} />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900 tabular-nums">
            {pageAddressTotal}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Repeat VIP (2+ Del)</span>
            <Sparkles className="size-4 text-amber-600" strokeWidth={2} />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900 tabular-nums">
            {pageVipCount}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12 text-xs text-muted-foreground gap-2">
            <Loader2 className="size-4 animate-spin" strokeWidth={2} />
            <span>Loading customers...</span>
          </div>
        ) : items.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">
            No customers match this search.
          </div>
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Primary Address</TableHead>
                    <TableHead>Status / Risk</TableHead>
                    <TableHead className="text-right">Orders</TableHead>
                    <TableHead className="text-right">Total Spent</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((c) => {
                    const detailHref = `/customers/${encodeURIComponent(c.customerKey)}`;
                    const primaryAddr = c.defaultAddress;
                    const extraCount = Math.max(0, c.addressCount - 1);
                    const isVip = c.deliveredCount >= 2;
                    const isRisk =
                      c.returnedCount > 0 &&
                      c.returnedCount >= c.deliveredCount;

                    return (
                      <TableRow key={c.customerKey}>
                        <TableCell>
                          <Link
                            href={detailHref}
                            className="font-bold text-slate-900 hover:underline"
                          >
                            {c.name}
                          </Link>
                          <p className="text-[11px] text-muted-foreground">
                            {c.isGuest ? "Guest checkout" : c.email}
                          </p>
                        </TableCell>
                        <TableCell className="text-xs tabular-nums">
                          {c.phone || "—"}
                        </TableCell>
                        <TableCell className="max-w-[260px]">
                          {primaryAddr ? (
                            <div className="space-y-1">
                              <p className="truncate text-xs text-slate-800">
                                {primaryAddr.address}
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge
                                  variant="outline"
                                  className={
                                    primaryAddr.zone === "inside_dhaka"
                                      ? "border-sky-200 bg-sky-50 text-sky-800 text-[10px]"
                                      : "border-amber-200 bg-amber-50 text-amber-800 text-[10px]"
                                  }
                                >
                                  {primaryAddr.zoneLabel}
                                </Badge>
                                {extraCount > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDrawerCustomerKey(c.customerKey)
                                    }
                                    className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 hover:bg-indigo-100"
                                  >
                                    +{extraCount} more
                                  </button>
                                )}
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setDrawerCustomerKey(c.customerKey)
                              }
                              className="text-xs font-medium text-indigo-600 hover:underline"
                            >
                              + Add address
                            </button>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {c.isGuest ? (
                              <Badge variant="outline">Guest</Badge>
                            ) : c.emailVerifiedAt ? (
                              <Badge variant="outline">
                                <UserCheck className="size-3" strokeWidth={1.9} />
                                Verified
                              </Badge>
                            ) : (
                              <Badge variant="outline">Unverified</Badge>
                            )}
                            {isVip && (
                              <Badge
                                variant="outline"
                                className="border-emerald-200 bg-emerald-50 text-emerald-700"
                              >
                                Repeat VIP
                              </Badge>
                            )}
                            {isRisk && (
                              <Badge
                                variant="outline"
                                className="border-rose-200 bg-rose-50 text-rose-700"
                              >
                                <ShieldAlert className="size-3" strokeWidth={1.9} />
                                Return Risk
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right tabular-nums font-bold">
                          {c.orderCount}
                        </TableCell>
                        <TableCell className="text-right tabular-nums font-bold">
                          {formatBdtPaisa(c.totalSpentPaisa)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              onClick={() =>
                                setDrawerCustomerKey(c.customerKey)
                              }
                            >
                              <MapPin className="size-3" strokeWidth={1.9} />
                              <span>Addresses ({c.addressCount})</span>
                            </Button>
                            <Button
                              nativeButton={false}
                              render={<Link href={detailHref} />}
                              size="xs"
                              variant="outline"
                            >
                              View
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            <div className="divide-y divide-border md:hidden">
              {items.map((c) => {
                const detailHref = `/customers/${encodeURIComponent(c.customerKey)}`;
                const primaryAddr = c.defaultAddress;
                const extraCount = Math.max(0, c.addressCount - 1);

                return (
                  <div key={c.customerKey} className="p-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={detailHref}
                          className="font-bold text-sm text-slate-900 hover:underline"
                        >
                          {c.name}
                        </Link>
                        <p className="truncate text-xs text-muted-foreground">
                          {c.isGuest ? "Guest checkout" : c.email}
                        </p>
                      </div>
                      <Badge variant="outline">
                        {c.isGuest
                          ? "Guest"
                          : c.emailVerifiedAt
                            ? "Verified"
                            : "Unverified"}
                      </Badge>
                    </div>

                    {primaryAddr && (
                      <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-700">
                            {primaryAddr.label} · {primaryAddr.zoneLabel}
                          </span>
                          {extraCount > 0 && (
                            <span className="text-[11px] font-bold text-indigo-600">
                              +{extraCount} more
                            </span>
                          )}
                        </div>
                        <p className="text-slate-600 break-words">
                          {primaryAddr.address}
                        </p>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground tabular-nums">
                        {c.phone || "No phone"} · {c.orderCount} orders
                      </span>
                      <strong className="tabular-nums">
                        {formatBdtPaisa(c.totalSpentPaisa)}
                      </strong>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-0.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="flex-1"
                        onClick={() => setDrawerCustomerKey(c.customerKey)}
                      >
                        <MapPin className="size-3.5" strokeWidth={1.9} />
                        <span>Addresses ({c.addressCount})</span>
                      </Button>
                      <Button
                        nativeButton={false}
                        render={<Link href={detailHref} />}
                        size="sm"
                        variant="outline"
                        className="flex-1"
                      >
                        View Profile
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      <Pagination
        page={meta.page}
        limit={meta.limit}
        total={meta.total}
        totalPages={meta.totalPages}
        onPageChange={(targetPage) => pushQuery({ page: targetPage })}
      />

      {/* Customer Addresses Management Sheet */}
      <Sheet
        open={Boolean(drawerCustomer)}
        onOpenChange={(open) => {
          if (!open) setDrawerCustomerKey(null);
        }}
      >
        <SheetContent
          side="right"
          className="w-full sm:max-w-lg overflow-y-auto p-0"
        >
          {drawerCustomer && (
            <>
              <SheetHeader className="border-b border-slate-100 p-5">
                <SheetTitle className="text-base font-extrabold text-slate-900">
                  {drawerCustomer.name}
                </SheetTitle>
                <p className="text-xs text-slate-500">
                  {drawerCustomer.phone || "No phone"}
                  {drawerCustomer.email ? ` · ${drawerCustomer.email}` : ""} ·{" "}
                  {drawerCustomer.orderCount} orders
                </p>
              </SheetHeader>
              <div className="p-5">
                <CustomerAddressesManager
                  customerKey={drawerCustomer.customerKey}
                  customerName={drawerCustomer.name}
                  defaultPhone={drawerCustomer.phone}
                  addresses={drawerCustomer.addresses}
                  onChanged={reloadCustomers}
                />
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

export default function CustomersPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-muted-foreground">
          Loading customers...
        </div>
      }
    >
      <CustomersContent />
    </Suspense>
  );
}
