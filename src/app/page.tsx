"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Loader2,
  PackageCheck,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AdminApiError, adminApiFetch } from "@/lib/api";
import {
  formatBdtPaisa,
  type AdminDashboardSnapshotDto,
  type AdminInventoryItemDto,
  type AdminOrderRowDto,
  type PaginationMeta,
} from "@/lib/contracts";

export default function AdminDashboardPage() {
  const [snapshot, setSnapshot] =
    React.useState<AdminDashboardSnapshotDto | null>(null);
  const [recentOrders, setRecentOrders] = React.useState<AdminOrderRowDto[]>(
    [],
  );
  const [lowStockItems, setLowStockItems] = React.useState<
    AdminInventoryItemDto[]
  >([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    Promise.all([
      adminApiFetch<AdminDashboardSnapshotDto>("/dashboard"),
      adminApiFetch<{ items: AdminOrderRowDto[]; meta: PaginationMeta }>(
        "/orders?limit=8",
      ),
      adminApiFetch<{ items: AdminInventoryItemDto[]; meta: PaginationMeta }>(
        "/inventory?lowStock=true&limit=8",
      ),
    ])
      .then(([dash, ord, inv]) => {
        if (!active) return;
        setSnapshot(dash);
        setRecentOrders(ord.items ?? []);
        setLowStockItems(inv.items ?? []);
      })
      .catch((err) => {
        if (!active) return;
        const msg =
          err instanceof AdminApiError
            ? err.message
            : "Could not load dashboard metrics.";
        toast.error(msg);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center gap-2 border border-border bg-white p-6 text-sm">
        <Loader2 className="size-4 animate-spin" strokeWidth={2} />
        <span>Loading dashboard KPIs...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Overview
          </p>
          <h1 className="text-2xl font-black uppercase tracking-tight">
            Store Dashboard
          </h1>
        </div>
        <Link
          href="/orders?needsReview=true"
          className="inline-flex min-h-10 items-center gap-2 border border-border bg-white px-3.5 text-xs font-bold uppercase tracking-wider hover:bg-muted"
        >
          <ShieldAlert className="size-4" strokeWidth={1.9} />
          <span>
            Needs Review ({snapshot?.needsReviewCount ?? 0})
          </span>
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="border border-border bg-white p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Today Sales
          </p>
          <p className="mt-2 text-2xl font-black tabular-nums">
            {formatBdtPaisa(snapshot?.sales.today.grandTotalPaisa ?? 0)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {snapshot?.sales.today.orderCount ?? 0} orders
          </p>
        </div>

        <div className="border border-border bg-white p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Last 7 Days
          </p>
          <p className="mt-2 text-2xl font-black tabular-nums">
            {formatBdtPaisa(snapshot?.sales.last7Days.grandTotalPaisa ?? 0)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {snapshot?.sales.last7Days.orderCount ?? 0} orders
          </p>
        </div>

        <div className="border border-border bg-white p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Last 30 Days
          </p>
          <p className="mt-2 text-2xl font-black tabular-nums">
            {formatBdtPaisa(snapshot?.sales.last30Days.grandTotalPaisa ?? 0)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {snapshot?.sales.last30Days.orderCount ?? 0} orders
          </p>
        </div>

        <Link
          href="/orders?needsReview=true"
          className="border border-border bg-white p-4 hover:bg-muted/50"
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Needs Review
          </p>
          <p className="mt-2 text-2xl font-black tabular-nums">
            {snapshot?.needsReviewCount ?? 0}
          </p>
          <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold">
            <span>Pending flagged</span>
            <ArrowRight className="size-3" strokeWidth={2} />
          </p>
        </Link>

        <Link
          href="/inventory?lowStock=true"
          className="border border-border bg-white p-4 hover:bg-muted/50"
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Low Stock Alerts
          </p>
          <p className="mt-2 text-2xl font-black tabular-nums">
            {snapshot?.lowStockCount ?? 0}
          </p>
          <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold">
            <span>Manage stock</span>
            <ArrowRight className="size-3" strokeWidth={2} />
          </p>
        </Link>
      </div>

      {/* Orders by status */}
      <section className="border border-border bg-white p-4 sm:p-5 space-y-3">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
          Orders by Status
        </h2>
        <div className="flex flex-wrap gap-2">
          {(snapshot?.ordersByStatus ?? []).length === 0 ? (
            <p className="text-xs text-muted-foreground">No orders yet.</p>
          ) : (
            (snapshot?.ordersByStatus ?? []).map((row) => (
              <Link
                key={row.status}
                href={`/orders?status=${encodeURIComponent(row.status)}`}
                className="inline-flex items-center gap-2 border border-border bg-background/60 px-3 py-2 text-xs font-bold uppercase hover:bg-muted"
              >
                <span>{row.status.replace("_", " ")}</span>
                <span className="bg-primary px-1.5 py-0.5 text-[10px] text-primary-foreground tabular-nums">
                  {row.count}
                </span>
              </Link>
            ))
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Recent Orders */}
        <section className="xl:col-span-7 border border-border bg-white">
          <div className="flex items-center justify-between border-b border-border p-4">
            <h2 className="text-sm font-extrabold uppercase tracking-wider">
              Recent Orders
            </h2>
            <Link
              href="/orders"
              className="text-xs font-bold uppercase underline underline-offset-4"
            >
              All Orders
            </Link>
          </div>

          {recentOrders.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground">
              No orders recorded yet.
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentOrders.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell className="font-bold">
                          <Link
                            href={`/orders/${order.id}`}
                            className="hover:underline"
                          >
                            {order.orderNumber}
                          </Link>
                          {order.needsReview && (
                            <Badge variant="destructive" className="ml-2">
                              Review
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <p className="font-semibold">
                            {order.shippingSnapshot.recipientName}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {order.phoneNormalized}
                          </p>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{order.status}</Badge>
                        </TableCell>
                        <TableCell className="text-right font-bold tabular-nums">
                          {formatBdtPaisa(order.grandTotal)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile cards */}
              <div className="divide-y divide-border md:hidden">
                {recentOrders.map((order) => (
                  <Link
                    key={order.id}
                    href={`/orders/${order.id}`}
                    className="block p-4 space-y-1.5 hover:bg-muted/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-sm">
                        {order.orderNumber}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {order.needsReview && (
                          <Badge variant="destructive">Review</Badge>
                        )}
                        <Badge variant="outline">{order.status}</Badge>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>{order.shippingSnapshot.recipientName}</span>
                      <strong className="text-foreground tabular-nums">
                        {formatBdtPaisa(order.grandTotal)}
                      </strong>
                    </div>
                  </Link>
                ))}
              </div>
            </>
          )}
        </section>

        {/* Low Stock Alerts */}
        <section className="xl:col-span-5 border border-border bg-white">
          <div className="flex items-center justify-between border-b border-border p-4">
            <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider">
              <AlertTriangle className="size-4" strokeWidth={1.9} />
              <span>Low Stock Alerts</span>
            </h2>
            <Link
              href="/inventory?lowStock=true"
              className="text-xs font-bold uppercase underline underline-offset-4"
            >
              Adjust Stock
            </Link>
          </div>

          {lowStockItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-6 text-center text-xs text-muted-foreground gap-2">
              <PackageCheck className="size-6" strokeWidth={1.7} />
              <span>All product variants are above threshold.</span>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {lowStockItems.map((item) => (
                <div
                  key={item.variantId}
                  className="flex items-center justify-between gap-3 p-3.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold">{item.productName}</p>
                    <p className="text-muted-foreground">
                      {item.size} / {item.colour} · {item.sku}
                    </p>
                  </div>
                  <Badge
                    variant={item.stockQty === 0 ? "destructive" : "secondary"}
                    className="tabular-nums"
                  >
                    {item.stockQty} left
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
