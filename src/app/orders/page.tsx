"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  Clock,
  Copy,
  Loader2,
  Search,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import { CourierAssignModal } from "@/components/admin/courier-assign-modal";
import {
  OrderStatusPill,
  PaymentStatusPill,
  RiskScorePill,
} from "@/components/admin/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  ORDER_STATUSES,
  type AdminOrderRiskDto,
  type AdminOrderRowDto,
  type PaginationMeta,
} from "@/lib/contracts";

function OrdersContent() {
  const router = useRouter();
  const sp = useSearchParams();

  const statusParam = sp.get("status") || "all";
  const qParam = sp.get("q") || "";
  const dateParam = sp.get("date") || "";
  const needsReviewParam = sp.get("needsReview") === "true";
  const pageParam = Math.max(1, Number.parseInt(sp.get("page") || "1", 10) || 1);

  const [searchInput, setSearchInput] = React.useState(qParam);
  const [orders, setOrders] = React.useState<AdminOrderRowDto[]>([]);
  const [riskMap, setRiskMap] = React.useState<Record<string, AdminOrderRiskDto>>({});
  const [meta, setMeta] = React.useState<PaginationMeta>({
    page: 1,
    limit: 25,
    total: 0,
    totalPages: 0,
  });
  const [loadedQueryKey, setLoadedQueryKey] = React.useState<string | null>(null);
  const [expiring, setExpiring] = React.useState(false);
  const [courierOrder, setCourierOrder] =
    React.useState<AdminOrderRowDto | null>(null);
  const [copiedTracking, setCopiedTracking] = React.useState<string | null>(
    null,
  );

  const currentQueryKey = `${statusParam}|${qParam}|${dateParam}|${needsReviewParam}|${pageParam}`;
  const loading = loadedQueryKey !== currentQueryKey;

  const handleCopyTracking = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedTracking(code);
      toast.success("Tracking ID copied");
      window.setTimeout(() => setCopiedTracking(null), 1800);
    } catch {
      toast.error("Could not copy tracking ID.");
    }
  };

  const loadRiskBatch = React.useCallback(async (items: AdminOrderRowDto[]) => {
    if (items.length === 0) {
      setRiskMap({});
      return;
    }
    try {
      const batch = await adminApiFetch<Record<string, AdminOrderRiskDto>>(
        "/ai/order-risk/batch",
        {
          method: "POST",
          body: JSON.stringify({ orderIds: items.map((o) => o.id) }),
        },
      );
      setRiskMap(batch ?? {});
    } catch {
      // Non-fatal: orders still render stored riskScore
    }
  }, []);

  const queryOrders = React.useCallback(async () => {
    const qs = new URLSearchParams();
    if (statusParam !== "all") qs.set("status", statusParam);
    if (qParam) qs.set("q", qParam);
    if (dateParam) qs.set("date", dateParam);
    if (needsReviewParam) qs.set("needsReview", "true");
    qs.set("page", String(pageParam));
    qs.set("limit", "25");

    return adminApiFetch<{
      items: AdminOrderRowDto[];
      meta: PaginationMeta;
    }>(`/orders?${qs.toString()}`);
  }, [statusParam, qParam, dateParam, needsReviewParam, pageParam]);

  const fetchOrders = React.useCallback(async () => {
    try {
      const data = await queryOrders();
      const items = data.items ?? [];
      setOrders(items);
      setMeta(data.meta);
      void loadRiskBatch(items);
    } catch (err) {
      const msg =
        err instanceof AdminApiError ? err.message : "Could not load orders.";
      toast.error(msg);
    } finally {
      setLoadedQueryKey(currentQueryKey);
    }
  }, [queryOrders, loadRiskBatch, currentQueryKey]);

  React.useEffect(() => {
    let active = true;
    queryOrders()
      .then((data) => {
        if (!active) return;
        const items = data.items ?? [];
        setOrders(items);
        setMeta(data.meta);
        void loadRiskBatch(items);
      })
      .catch((err) => {
        if (active) {
          const msg =
            err instanceof AdminApiError
              ? err.message
              : "Could not load orders.";
          toast.error(msg);
        }
      })
      .finally(() => {
        if (active) setLoadedQueryKey(currentQueryKey);
      });
    return () => {
      active = false;
    };
  }, [queryOrders, loadRiskBatch, currentQueryKey]);

  const pushFilter = (patch: {
    status?: string;
    q?: string;
    date?: string;
    needsReview?: boolean;
    page?: number;
  }) => {
    const nextStatus = patch.status ?? statusParam;
    const nextQ = patch.q ?? qParam;
    const nextDate = patch.date ?? dateParam;
    const nextNeedsReview = patch.needsReview ?? needsReviewParam;
    const nextPage = patch.page ?? 1;

    const qs = new URLSearchParams();
    if (nextStatus && nextStatus !== "all") qs.set("status", nextStatus);
    if (nextQ.trim()) qs.set("q", nextQ.trim());
    if (nextDate) qs.set("date", nextDate);
    if (nextNeedsReview) qs.set("needsReview", "true");
    if (nextPage > 1) qs.set("page", String(nextPage));
    const str = qs.toString();
    router.push(str ? `/orders?${str}` : "/orders");
  };

  const handleExpirePending = async () => {
    setExpiring(true);
    try {
      const res = await adminApiFetch<{ expiredCount: number }>(
        "/orders/expire-pending",
        { method: "POST" },
      );
      toast.success(`Expired ${res.expiredCount ?? 0} unconfirmed order(s).`);
      void fetchOrders();
    } catch (err) {
      const msg =
        err instanceof AdminApiError
          ? err.message
          : "Could not expire pending orders.";
      toast.error(msg);
    } finally {
      setExpiring(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Fulfillment
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Orders ({meta.total})
          </h1>
        </div>

        <Button
          type="button"
          variant="outline"
          disabled={expiring}
          onClick={handleExpirePending}
        >
          {expiring ? (
            <Loader2 className="size-4 animate-spin" strokeWidth={2} />
          ) : (
            <Clock className="size-4" strokeWidth={1.9} />
          )}
          <span>Expire Unconfirmed Pending</span>
        </Button>
      </div>

      {/* Filters Bar */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm md:grid-cols-12 md:items-center">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            pushFilter({ q: searchInput, page: 1 });
          }}
          className="flex gap-2 md:col-span-5"
        >
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-3 left-3 size-4 text-slate-400"
              strokeWidth={1.9}
            />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search HF-..., phone, or name"
              className="pl-9"
            />
          </div>
          <Button type="submit">Search</Button>
        </form>

        <div className="md:col-span-3">
          <Select
            value={statusParam}
            onValueChange={(val) => pushFilter({ status: val || "all", page: 1 })}
          >
            <SelectTrigger className="w-full" aria-label="Filter by status">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {ORDER_STATUSES.map((st) => (
                <SelectItem key={st} value={st}>
                  {st.replace("_", " ").toUpperCase()}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="md:col-span-2">
          <Input
            type="date"
            aria-label="Filter by date"
            value={dateParam}
            onChange={(e) => pushFilter({ date: e.target.value, page: 1 })}
          />
        </div>

        <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 md:col-span-2">
          <Checkbox
            checked={needsReviewParam}
            onCheckedChange={(checked) =>
              pushFilter({ needsReview: Boolean(checked), page: 1 })
            }
          />
          <span>Needs Review</span>
        </label>
      </div>

      {/* Results */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center gap-2 p-8 justify-center text-sm text-slate-500">
            <Loader2 className="size-4 animate-spin text-indigo-600" strokeWidth={2} />
            <span>Loading orders...</span>
          </div>
        ) : orders.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No orders match the current filters.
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
                    <TableHead>Payment</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Courier</TableHead>
                    <TableHead>Risk Score</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.map((order) => {
                    const tracking =
                      order.courierTrackingCode || order.trackingCode;
                    const courierLabel =
                      order.courierName ||
                      (order.courierProvider === "steadfast"
                        ? "Steadfast"
                        : order.courierProvider);
                    const isApi =
                      order.courierMode === "api" ||
                      order.courierProvider === "steadfast" ||
                      order.courierProvider === "steadfast_api";
                    const risk = riskMap[order.id];

                    return (
                      <TableRow key={order.id}>
                        <TableCell className="font-bold text-slate-900">
                          <Link
                            href={`/orders/${order.id}`}
                            className="hover:text-indigo-600 hover:underline"
                          >
                            {order.orderNumber}
                          </Link>
                        </TableCell>
                        <TableCell>
                          <p className="font-semibold text-slate-800">
                            {order.shippingSnapshot.recipientName}
                          </p>
                          <p className="text-xs text-slate-500 tabular-nums">
                            {order.phoneNormalized} ·{" "}
                            {order.shippingSnapshot.district}
                          </p>
                        </TableCell>
                        <TableCell className="space-y-1">
                          <p className="text-xs font-bold text-slate-700 uppercase">
                            {order.paymentMethod === "bkash_manual"
                              ? "bKash"
                              : "COD"}
                          </p>
                          <PaymentStatusPill status={order.paymentStatus} />
                        </TableCell>
                        <TableCell>
                          <OrderStatusPill status={order.status} />
                        </TableCell>
                        <TableCell className="text-xs">
                          {courierLabel ? (
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-1">
                                <Badge variant="outline">{courierLabel}</Badge>
                                <Badge variant="secondary">
                                  {isApi ? "API" : "Manual"}
                                </Badge>
                              </div>
                              {tracking && (
                                <button
                                  type="button"
                                  onClick={() => void handleCopyTracking(tracking)}
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums text-slate-500 hover:text-slate-900 cursor-pointer"
                                  title="Copy tracking ID"
                                >
                                  <span>{tracking}</span>
                                  {copiedTracking === tracking ? (
                                    <Check className="size-3 text-emerald-600" strokeWidth={2} />
                                  ) : (
                                    <Copy className="size-3" strokeWidth={1.8} />
                                  )}
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">
                              Unassigned
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <RiskScorePill
                            score={risk?.score ?? order.riskScore}
                            level={risk?.level}
                            needsReview={order.needsReview}
                          />
                        </TableCell>
                        <TableCell className="text-xs text-slate-500 tabular-nums">
                          {new Date(order.createdAt).toLocaleDateString("en-GB")}
                        </TableCell>
                        <TableCell className="text-right font-bold text-slate-900 tabular-nums">
                          {formatBdtPaisa(order.grandTotal)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            disabled={
                              order.status === "cancelled" ||
                              order.status === "returned"
                            }
                            onClick={() => setCourierOrder(order)}
                          >
                            <Truck className="size-3" strokeWidth={1.9} />
                            <span>
                              {courierLabel ? "Edit Courier" : "Send to Courier"}
                            </span>
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Mobile cards */}
            <div className="divide-y divide-slate-100 md:hidden">
              {orders.map((order) => {
                const tracking = order.courierTrackingCode || order.trackingCode;
                const courierLabel =
                  order.courierName ||
                  (order.courierProvider === "steadfast"
                    ? "Steadfast"
                    : order.courierProvider);
                const isApi =
                  order.courierMode === "api" ||
                  order.courierProvider === "steadfast" ||
                  order.courierProvider === "steadfast_api";
                const risk = riskMap[order.id];

                return (
                  <div key={order.id} className="p-4 space-y-2.5">
                    <Link
                      href={`/orders/${order.id}`}
                      className="block space-y-1.5 hover:opacity-85"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-slate-900">
                          {order.orderNumber}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <RiskScorePill
                            score={risk?.score ?? order.riskScore}
                            level={risk?.level}
                            needsReview={order.needsReview}
                          />
                          <OrderStatusPill status={order.status} />
                        </div>
                      </div>
                      <p className="text-xs font-medium text-slate-700">
                        {order.shippingSnapshot.recipientName} ·{" "}
                        {order.phoneNormalized}
                      </p>
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>
                          {order.paymentMethod === "bkash_manual"
                            ? "bKash"
                            : "COD"}{" "}
                          ·{" "}
                          {new Date(order.createdAt).toLocaleDateString("en-GB")}
                        </span>
                        <strong className="text-sm text-slate-900 tabular-nums">
                          {formatBdtPaisa(order.grandTotal)}
                        </strong>
                      </div>
                    </Link>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        {courierLabel ? (
                          <>
                            <Badge variant="outline">{courierLabel}</Badge>
                            <Badge variant="secondary">
                              {isApi ? "API" : "Manual"}
                            </Badge>
                            {tracking && (
                              <span className="font-semibold tabular-nums text-slate-600">
                                {tracking}
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-slate-400">
                            No courier
                          </span>
                        )}
                      </div>

                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={
                          order.status === "cancelled" ||
                          order.status === "returned"
                        }
                        onClick={() => setCourierOrder(order)}
                      >
                        <Truck className="size-3" strokeWidth={1.9} />
                        <span>
                          {courierLabel ? "Edit Courier" : "Send to Courier"}
                        </span>
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Pagination */}
      <Pagination
        page={meta.page}
        limit={meta.limit}
        total={meta.total}
        totalPages={meta.totalPages}
        onPageChange={(targetPage) => pushFilter({ page: targetPage })}
      />

      <CourierAssignModal
        order={courierOrder}
        open={Boolean(courierOrder)}
        onOpenChange={(open) => {
          if (!open) setCourierOrder(null);
        }}
        onSuccess={(updated) => {
          setOrders((prev) =>
            prev.map((row) => (row.id === updated.id ? updated : row)),
          );
        }}
      />
    </div>
  );
}

export default function AdminOrdersPage() {
  return (
    <React.Suspense
      fallback={
        <div className="p-6 text-sm text-slate-500">Loading orders...</div>
      }
    >
      <OrdersContent />
    </React.Suspense>
  );
}
