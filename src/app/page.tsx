"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  FileText,
  Loader2,
  PackageCheck,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { useAdminCommand } from "@/components/admin/admin-command-context";
import { AiBriefingCard } from "@/components/admin/ai-briefing-card";
import { AiRestockCard } from "@/components/admin/ai-restock-card";
import {
  AnalyticsChartsGrid,
  ExecutiveKpiGrid,
  LowStockRunwayBanner,
} from "@/components/admin/analytics-charts";
import {
  DateMonthPicker,
  rangeToDates,
} from "@/components/admin/date-month-picker";
import {
  AiDigestPrintSheet,
  useDynamicPrint,
} from "@/components/admin/print-sheets";
import { OrderStatusPill, RiskScorePill } from "@/components/admin/status-badge";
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
  type AdminAiDigestDto,
  type AdminAnalyticsOverviewDto,
  type AdminInventoryItemDto,
  type AdminOrderRowDto,
  type AdminSettingsPayload,
  type PaginationMeta,
} from "@/lib/contracts";
import { normalizeDeliveryZoneLabel } from "@/lib/pdf-fulfillment";

export default function AdminDashboardPage() {
  const {
    range,
    setRange,
    month,
    selectMonth,
    year,
    selectYear,
    customFrom,
    customTo,
    selectCustomRange,
  } = useAdminCommand();
  const { triggerPrint } = useDynamicPrint();

  const [analytics, setAnalytics] =
    React.useState<AdminAnalyticsOverviewDto | null>(null);
  const [recentOrders, setRecentOrders] = React.useState<AdminOrderRowDto[]>(
    [],
  );
  const [lowStockItems, setLowStockItems] = React.useState<
    AdminInventoryItemDto[]
  >([]);
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const [digestPrint, setDigestPrint] = React.useState<AdminAiDigestDto | null>(
    null,
  );
  const [digestSettings, setDigestSettings] =
    React.useState<AdminSettingsPayload | null>(null);

  const queryKey = `${range}|${month}|${year}|${customFrom}|${customTo}`;

  React.useEffect(() => {
    let active = true;
    const qs = new URLSearchParams({ range });
    if (range === "month") qs.set("month", month);
    if (range === "custom" && customFrom && customTo) {
      qs.set("from", customFrom);
      qs.set("to", customTo);
    }
    qs.set("year", String(year));

    Promise.all([
      adminApiFetch<AdminAnalyticsOverviewDto>(
        `/analytics/overview?${qs.toString()}`,
      ),
      adminApiFetch<{ items: AdminOrderRowDto[]; meta: PaginationMeta }>(
        "/orders?limit=8",
      ),
      adminApiFetch<{ items: AdminInventoryItemDto[]; meta: PaginationMeta }>(
        "/inventory?lowStock=true&limit=8",
      ),
    ])
      .then(([ana, ord, inv]) => {
        if (!active) return;
        setAnalytics(ana);
        setRecentOrders(ord.items ?? []);
        setLowStockItems(inv.items ?? []);
        setLoadedKey(queryKey);
      })
      .catch((err) => {
        if (!active) return;
        const msg =
          err instanceof AdminApiError
            ? err.message
            : "Could not load dashboard metrics.";
        toast.error(msg);
        setLoadedKey(queryKey);
      });
    return () => {
      active = false;
    };
  }, [range, month, year, customFrom, customTo, queryKey]);

  const loading = loadedKey !== queryKey || !analytics;
  const syncedDates = rangeToDates(range, month, year, customFrom, customTo);

  return (
    <>
    <div className="no-print space-y-6">
      {/* Header + Single Sleek Calendar Date & Month Picker */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Command Center
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Store Analytics &amp; Operations
          </h1>
          {analytics && (
            <p className="mt-0.5 text-xs text-slate-500">
              Showing{" "}
              <strong className="text-slate-800">{analytics.periodLabel}</strong>{" "}
              · {analytics.comparisonLabel} (Asia/Dhaka)
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateMonthPicker
            range={range}
            month={month}
            year={year}
            customFrom={customFrom}
            customTo={customTo}
            onSelectPreset={setRange}
            onSelectMonth={selectMonth}
            onSelectYear={selectYear}
            onSelectCustomRange={selectCustomRange}
          />
          <Link
            href={`/reports?month=${encodeURIComponent(analytics?.month || month)}&from=${encodeURIComponent(syncedDates.from)}&to=${encodeURIComponent(syncedDates.to)}`}
            className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 text-xs font-bold text-indigo-700 transition-colors hover:bg-indigo-100"
          >
            <FileText className="size-4" strokeWidth={2} />
            <span>Open Report</span>
          </Link>
          <Link
            href="/orders?needsReview=true"
            className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100"
          >
            <ShieldAlert className="size-4" strokeWidth={2} />
            <span>
              Review ({analytics?.kpis.highRiskCount ?? 0})
            </span>
          </Link>
        </div>
      </div>

      {/* 1. AI Daily Executive Briefing */}
      <AiBriefingCard
        onPrintDigest={(digest, s) => {
          setDigestPrint(digest);
          setDigestSettings(s);
          window.setTimeout(() => triggerPrint("a4"), 80);
        }}
      />

      {/* 2. Executive KPIs + Charts */}
      {loading || !analytics ? (
        <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-10 text-sm font-medium text-slate-500 shadow-sm">
          <Loader2 className="size-4 animate-spin text-indigo-600" strokeWidth={2} />
          <span>Loading analytics...</span>
        </div>
      ) : (
        <>
          <ExecutiveKpiGrid analytics={analytics} />
          <LowStockRunwayBanner analytics={analytics} />
          <AnalyticsChartsGrid
            analytics={analytics}
            onSelectMonth={selectMonth}
          />
        </>
      )}

      {/* 3. AI Smart Restock & Demand Forecaster */}
      <AiRestockCard />

      {/* 4. Recent Orders + Low Stock Quick Tables */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Recent Orders */}
        <section className="xl:col-span-7 rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-bold text-slate-900">Recent Orders</h2>
            <Link
              href="/orders"
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              View All Orders
            </Link>
          </div>

          {recentOrders.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No orders recorded yet.
            </div>
          ) : (
            <>
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Risk</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentOrders.map((order) => (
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
                            {normalizeDeliveryZoneLabel(
                              order.deliveryZone,
                              order.shippingSnapshot.district,
                            )}
                          </p>
                        </TableCell>
                        <TableCell>
                          <OrderStatusPill status={order.status} />
                        </TableCell>
                        <TableCell>
                          <RiskScorePill
                            score={order.riskScore}
                            needsReview={order.needsReview}
                          />
                        </TableCell>
                        <TableCell className="text-right font-bold text-slate-900 tabular-nums">
                          {formatBdtPaisa(order.grandTotal)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="divide-y divide-slate-100 md:hidden">
                {recentOrders.map((order) => (
                  <Link
                    key={order.id}
                    href={`/orders/${order.id}`}
                    className="block p-4 space-y-2 hover:bg-slate-50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-slate-900">
                        {order.orderNumber}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <RiskScorePill
                          score={order.riskScore}
                          needsReview={order.needsReview}
                        />
                        <OrderStatusPill status={order.status} />
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>{order.shippingSnapshot.recipientName}</span>
                      <strong className="text-slate-900 tabular-nums">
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
        <section className="xl:col-span-5 rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <AlertTriangle className="size-4 text-amber-500" strokeWidth={2} />
              <span>Low Stock Alerts</span>
            </h2>
            <Link
              href="/inventory?lowStock=true"
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              Adjust Stock
            </Link>
          </div>

          {lowStockItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-8 text-center text-xs text-slate-500 gap-2">
              <PackageCheck className="size-6 text-emerald-500" strokeWidth={1.8} />
              <span>All product variants are above threshold.</span>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {lowStockItems.map((item) => (
                <div
                  key={item.variantId}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-slate-900">
                      {item.productName}
                    </p>
                    <p className="text-slate-500">
                      {item.size} / {item.colour} · {item.sku}
                    </p>
                  </div>
                  <span
                    className={
                      item.stockQty === 0
                        ? "rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 tabular-nums"
                        : "rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 tabular-nums"
                    }
                  >
                    {item.stockQty} left
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
    <AiDigestPrintSheet digest={digestPrint} settings={digestSettings} />
    </>
  );
}
