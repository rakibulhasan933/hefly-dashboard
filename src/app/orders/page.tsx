"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Search,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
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
  const [meta, setMeta] = React.useState<PaginationMeta>({
    page: 1,
    limit: 25,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = React.useState(true);
  const [expiring, setExpiring] = React.useState(false);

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
    setLoading(true);
    try {
      const data = await queryOrders();
      setOrders(data.items ?? []);
      setMeta(data.meta);
    } catch (err) {
      const msg =
        err instanceof AdminApiError ? err.message : "Could not load orders.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [queryOrders]);

  React.useEffect(() => {
    let active = true;
    queryOrders()
      .then((data) => {
        if (active) {
          setOrders(data.items ?? []);
          setMeta(data.meta);
        }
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
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [queryOrders]);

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
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Fulfillment
          </p>
          <h1 className="text-2xl font-black uppercase tracking-tight">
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
      <div className="grid grid-cols-1 gap-3 border border-border bg-white p-4 md:grid-cols-12 md:items-center">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            pushFilter({ q: searchInput, page: 1 });
          }}
          className="flex gap-2 md:col-span-5"
        >
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground"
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

        <label className="flex min-h-10 cursor-pointer items-center gap-2 border border-border px-3 text-xs font-bold uppercase md:col-span-2">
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
      <div className="border border-border bg-white">
        {loading ? (
          <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" strokeWidth={2} />
            <span>Loading orders...</span>
          </div>
        ) : orders.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground">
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
                    <TableHead>Risk</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell className="font-black">
                        <Link
                          href={`/orders/${order.id}`}
                          className="hover:underline"
                        >
                          {order.orderNumber}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <p className="font-semibold">
                          {order.shippingSnapshot.recipientName}
                        </p>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          {order.phoneNormalized} · {order.shippingSnapshot.area}
                        </p>
                      </TableCell>
                      <TableCell className="text-xs">
                        <p className="font-bold uppercase">
                          {order.paymentMethod === "bkash_manual"
                            ? "bKash"
                            : "COD"}
                        </p>
                        <p className="text-muted-foreground">
                          {order.paymentStatus.replace("_", " ")}
                        </p>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            order.status === "delivered"
                              ? "success"
                              : order.status === "cancelled" ||
                                  order.status === "delivery_failed"
                                ? "destructive"
                                : "outline"
                          }
                        >
                          {order.status.replace("_", " ")}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {order.needsReview ? (
                          <Badge variant="destructive">
                            <ShieldAlert className="size-3" strokeWidth={2} />
                            Review ({order.riskScore})
                          </Badge>
                        ) : order.riskScore > 0 ? (
                          <Badge variant="secondary">
                            Score {order.riskScore}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Clean
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(order.createdAt).toLocaleDateString("en-GB")}
                      </TableCell>
                      <TableCell className="text-right font-black tabular-nums">
                        {formatBdtPaisa(order.grandTotal)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile cards */}
            <div className="divide-y divide-border md:hidden">
              {orders.map((order) => (
                <Link
                  key={order.id}
                  href={`/orders/${order.id}`}
                  className="block p-4 space-y-2 hover:bg-muted/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-sm">
                      {order.orderNumber}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {order.needsReview && (
                        <Badge variant="destructive">
                          Review ({order.riskScore})
                        </Badge>
                      )}
                      <Badge variant="outline">
                        {order.status.replace("_", " ")}
                      </Badge>
                    </div>
                  </div>
                  <p className="text-xs font-semibold">
                    {order.shippingSnapshot.recipientName} ·{" "}
                    {order.phoneNormalized}
                  </p>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      {order.paymentMethod === "bkash_manual" ? "bKash" : "COD"}{" "}
                      · {new Date(order.createdAt).toLocaleDateString("en-GB")}
                    </span>
                    <strong className="text-sm text-foreground tabular-nums">
                      {formatBdtPaisa(order.grandTotal)}
                    </strong>
                  </div>
                </Link>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Pagination */}
      {meta.totalPages > 1 && (
        <div className="flex items-center justify-between border border-border bg-white p-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={meta.page <= 1}
            onClick={() => pushFilter({ page: meta.page - 1 })}
          >
            <ChevronLeft className="size-4" strokeWidth={1.9} />
            <span>Previous</span>
          </Button>
          <span className="text-xs font-bold uppercase tabular-nums">
            Page {meta.page} of {meta.totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={meta.page >= meta.totalPages}
            onClick={() => pushFilter({ page: meta.page + 1 })}
          >
            <span>Next</span>
            <ChevronRight className="size-4" strokeWidth={1.9} />
          </Button>
        </div>
      )}
    </div>
  );
}

export default function AdminOrdersPage() {
  return (
    <React.Suspense
      fallback={
        <div className="p-6 text-sm text-muted-foreground">Loading orders...</div>
      }
    >
      <OrdersContent />
    </React.Suspense>
  );
}
