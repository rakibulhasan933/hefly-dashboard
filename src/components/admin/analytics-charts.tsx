"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  Clock,
  MapPin,
  Megaphone,
  PackageCheck,
  PieChart as PieChartIcon,
  RotateCcw,
  ShoppingBag,
  TrendingUp,
  Truck,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  formatBdtPaisa,
  type AdminAnalyticsOverviewDto,
  type OrderStatus,
} from "@/lib/contracts";
import { cn } from "@/lib/utils";

const PIPELINE_COLORS: Record<OrderStatus, string> = {
  pending: "#f59e0b",
  confirmed: "#3b82f6",
  shipped: "#8b5cf6",
  delivered: "#10b981",
  returned: "#f43f5e",
  delivery_failed: "#fb7185",
  cancelled: "#94a3b8",
};

const emptySubscribe = () => () => {};

function useMounted(): boolean {
  return React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

function formatShortBdt(taka: number): string {
  if (taka >= 100_000) return `৳${(taka / 1000).toFixed(0)}k`;
  if (taka >= 1_000) return `৳${(taka / 1000).toFixed(1)}k`;
  return `৳${taka}`;
}

function DeltaPill({
  delta,
  invertGood = false,
}: {
  delta: number;
  invertGood?: boolean;
}) {
  const positive = delta >= 0;
  const isGood = invertGood ? !positive : positive;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums",
        isGood
          ? "bg-emerald-50 text-emerald-700"
          : "bg-rose-50 text-rose-700",
      )}
    >
      {positive ? (
        <ArrowUpRight className="size-3" strokeWidth={2.2} />
      ) : (
        <ArrowDownRight className="size-3" strokeWidth={2.2} />
      )}
      <span>
        {positive ? "+" : ""}
        {delta}%
      </span>
    </span>
  );
}

function MiniSparkline({
  values,
  color,
}: {
  values: number[];
  color: string;
}) {
  const mounted = useMounted();
  const data = React.useMemo(
    () => values.map((v, idx) => ({ idx, v })),
    [values],
  );
  if (!mounted || data.length === 0) {
    return <div className="h-9 w-20" />;
  }
  return (
    <div className="h-9 w-20 shrink-0">
      <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
        <LineChart data={data}>
          <Line
            type="monotone"
            dataKey="v"
            stroke={color}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ExecutiveKpiGrid({
  analytics,
}: {
  analytics: AdminAnalyticsOverviewDto;
}) {
  const k = analytics.kpis;
  const rangeLabel = analytics.periodLabel || analytics.range.toUpperCase();
  const compLabel = analytics.comparisonLabel || "vs prev";

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {/* 1. Gross Orders & Order Value */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm space-y-3">
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex size-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <ShoppingBag className="size-5" strokeWidth={2} />
          </span>
          <DeltaPill delta={k.grossValueDeltaPct} />
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500">
            Gross Value ({rangeLabel})
          </p>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
            {formatBdtPaisa(k.grossOrderValuePaisa)}
          </p>
        </div>
        <div className="flex items-end justify-between gap-2 pt-1 border-t border-slate-100">
          <span className="text-xs text-slate-500 tabular-nums">
            <strong className="text-slate-800">{k.grossOrdersCount}</strong>{" "}
            orders · {compLabel}
          </span>
          <MiniSparkline values={k.sparklines.orders} color="#4f46e5" />
        </div>
      </div>

      {/* 2. Delivered Cash Collected & Success Rate */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm space-y-3">
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <PackageCheck className="size-5" strokeWidth={2} />
          </span>
          <DeltaPill delta={k.deliveredDeltaPct} />
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500">
            Delivered Cash ({rangeLabel})
          </p>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
            {formatBdtPaisa(k.deliveredRevenuePaisa)}
          </p>
        </div>
        <div className="flex items-end justify-between gap-2 pt-1 border-t border-slate-100">
          <span className="text-xs text-slate-500 tabular-nums">
            Success{" "}
            <strong className="text-emerald-700">
              {k.deliverySuccessRatePct}%
            </strong>{" "}
            ({k.deliveredCount})
          </span>
          <MiniSparkline values={k.sparklines.delivered} color="#10b981" />
        </div>
      </div>

      {/* 3. Pending Dispatch & In-Courier */}
      <Link
        href="/orders?status=pending"
        className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-all hover:border-violet-300 space-y-3 block"
      >
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex size-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
            <Truck className="size-5" strokeWidth={2} />
          </span>
          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700 tabular-nums">
            Live Queue
          </span>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500">
            Pending Dispatch
          </p>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
            {k.pendingDispatchCount}
          </p>
        </div>
        <div className="flex items-end justify-between gap-2 pt-1 border-t border-slate-100">
          <span className="text-xs text-slate-500 tabular-nums">
            <strong className="text-violet-700">{k.inCourierCount}</strong> in
            courier transit
          </span>
          <MiniSparkline values={k.sparklines.pending} color="#8b5cf6" />
        </div>
      </Link>

      {/* 4. Return / Cancel Rate & High-Risk */}
      <Link
        href="/orders?needsReview=true"
        className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-all hover:border-rose-300 space-y-3 block"
      >
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex size-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <RotateCcw className="size-5" strokeWidth={2} />
          </span>
          <DeltaPill delta={k.returnCancelDeltaPct} invertGood />
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500">
            Return / Cancel Rate
          </p>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
            {k.returnCancelRatePct}%
          </p>
        </div>
        <div className="flex items-end justify-between gap-2 pt-1 border-t border-slate-100">
          <span className="text-xs text-slate-500 tabular-nums">
            <strong className="text-rose-600">{k.highRiskCount}</strong>{" "}
            high-risk flagged
          </span>
          <MiniSparkline values={k.sparklines.returns} color="#f43f5e" />
        </div>
      </Link>

      {/* 5. Low-Stock Variants Alert */}
      <Link
        href="/inventory?lowStock=true"
        className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-all hover:border-amber-300 space-y-3 block"
      >
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <AlertTriangle className="size-5" strokeWidth={2} />
          </span>
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-[11px] font-bold",
              k.lowStockVariantsCount > 0
                ? "bg-amber-50 text-amber-700"
                : "bg-emerald-50 text-emerald-700",
            )}
          >
            {k.lowStockVariantsCount > 0 ? "Action Needed" : "Healthy"}
          </span>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500">
            Low-Stock Variants
          </p>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
            {k.lowStockVariantsCount}
          </p>
        </div>
        <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-xs text-slate-500">
          <span>Active SKUs at/below threshold</span>
          <Boxes className="size-4 text-amber-500" strokeWidth={2} />
        </div>
      </Link>
    </div>
  );
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
    dataKey?: string;
  }>;
  label?: string;
  isCurrency?: boolean;
}

function ChartTooltip({
  active,
  payload,
  label,
  isCurrency = true,
}: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 backdrop-blur px-3 py-2 text-xs shadow-lg space-y-1">
      {label && <p className="font-bold text-slate-900">{label}</p>}
      {payload.map((entry, idx) => (
        <div
          key={`${entry.name}-${idx}`}
          className="flex items-center justify-between gap-4 tabular-nums"
        >
          <span className="flex items-center gap-1.5 text-slate-600">
            <span
              className="size-2 rounded-full"
              style={{ backgroundColor: entry.color || "#4f46e5" }}
            />
            {entry.name}
          </span>
          <strong className="text-slate-900">
            {isCurrency
              ? `৳${Math.round(Number(entry.value ?? 0)).toLocaleString("en-US")}`
              : Number(entry.value ?? 0).toLocaleString("en-US")}
          </strong>
        </div>
      ))}
    </div>
  );
}

export function AnalyticsChartsGrid({
  analytics,
  onSelectMonth,
}: {
  analytics: AdminAnalyticsOverviewDto;
  onSelectMonth?: (ym: string) => void;
}) {
  const mounted = useMounted();

  const monthlyData = React.useMemo(
    () =>
      (analytics.monthlySeries ?? []).map((m) => ({
        month: m.month,
        label: m.label,
        Ordered: Math.round(m.orderedAmountPaisa / 100),
        Delivered: Math.round(m.deliveredAmountPaisa / 100),
        Returned: Math.round(m.returnedAmountPaisa / 100),
        Orders: m.orderCount,
        isSelected: analytics.month === m.month,
      })),
    [analytics.monthlySeries, analytics.month],
  );

  const revenueData = React.useMemo(
    () =>
      analytics.dailySeries.map((d) => ({
        label: d.label,
        Ordered: Math.round(d.orderedAmountPaisa / 100),
        Delivered: Math.round(d.deliveredAmountPaisa / 100),
        Returned: Math.round(d.returnedAmountPaisa / 100),
        Orders: d.orderCount,
      })),
    [analytics.dailySeries],
  );

  const pipelineData = React.useMemo(
    () => analytics.pipeline.filter((p) => p.count > 0),
    [analytics.pipeline],
  );
  const pipelineTotal = React.useMemo(
    () => analytics.pipeline.reduce((sum, p) => sum + p.count, 0),
    [analytics.pipeline],
  );

  const courierData = React.useMemo(
    () =>
      analytics.couriers.map((c) => ({
        name: c.courierName,
        Delivered: c.deliveredCount,
        Returned: c.returnedCount + c.failedCount,
        InTransit: c.inTransitCount,
        SuccessRate: c.successRatePct,
      })),
    [analytics.couriers],
  );

  const cityData = React.useMemo(
    () =>
      analytics.cities.slice(0, 7).map((c) => ({
        city: c.city,
        Orders: c.orderCount,
        Revenue: Math.round(c.revenuePaisa / 100),
        returnRatePct: c.returnRatePct,
      })),
    [analytics.cities],
  );

  const campaignData = React.useMemo(
    () =>
      analytics.campaigns.map((c) => ({
        source: c.source,
        Orders: c.orders,
        DeliveredRevenue: Math.round(c.deliveredRevenuePaisa / 100),
        deliveryRatePct: c.deliveryRatePct,
      })),
    [analytics.campaigns],
  );

  const maxSizeUnits = Math.max(
    1,
    ...analytics.sizes.map((s) => s.unitsSold),
  );

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* 0. Clickable 12-Month Performance Overview (Jan-Dec) */}
      {monthlyData.length > 0 && (
        <section className="xl:col-span-12 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex size-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                <TrendingUp className="size-4.5" strokeWidth={2} />
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Monthly Performance ({analytics.year})
                </h3>
                <p className="text-xs text-slate-500">
                  Ordered vs Delivered revenue across Jan–Dec · Click any month bar to switch dashboard filter
                </p>
              </div>
            </div>
            {onSelectMonth && (
              <div className="flex flex-wrap gap-1">
                {monthlyData.map((m) => (
                  <button
                    key={m.month}
                    type="button"
                    onClick={() => onSelectMonth(m.month)}
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-bold transition-colors cursor-pointer",
                      m.isSelected
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700",
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="h-[230px] w-full">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                <BarChart
                  data={monthlyData}
                  margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                  onClick={(state) => {
                    const idx =
                      typeof state?.activeTooltipIndex === "number"
                        ? state.activeTooltipIndex
                        : -1;
                    const entry = monthlyData[idx];
                    if (entry && onSelectMonth) {
                      onSelectMonth(entry.month);
                    }
                  }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#f1f5f9"
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={formatShortBdt}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<ChartTooltip isCurrency />} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    dataKey="Ordered"
                    name="Ordered (৳)"
                    fill="#4f46e5"
                    radius={[6, 6, 0, 0]}
                    className="cursor-pointer"
                  />
                  <Bar
                    dataKey="Delivered"
                    name="Delivered (৳)"
                    fill="#10b981"
                    radius={[6, 6, 0, 0]}
                    className="cursor-pointer"
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full animate-pulse rounded-xl bg-slate-100" />
            )}
          </div>
        </section>
      )}

      {/* 1. Ordered vs Delivered vs Returned Revenue */}
      <section className="xl:col-span-8 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <TrendingUp className="size-4.5" strokeWidth={2} />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Ordered vs Delivered vs Returned Revenue
              </h3>
              <p className="text-xs text-slate-500">
                Daily BDT (৳) volume across {analytics.periodLabel}
              </p>
            </div>
          </div>
        </div>

        <div className="h-72 w-full">
          {!mounted ? (
            <div className="h-full w-full rounded-xl bg-slate-50 animate-pulse" />
          ) : revenueData.every(
              (d) => d.Ordered === 0 && d.Delivered === 0 && d.Returned === 0,
            ) ? (
            <div className="flex h-full items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-500">
              No revenue activity recorded in this window yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
              <AreaChart
                data={revenueData}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="gradOrdered" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradDelivered" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradReturned" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={20}
                />
                <YAxis
                  tickFormatter={formatShortBdt}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip content={<ChartTooltip isCurrency />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area
                  type="monotone"
                  dataKey="Ordered"
                  stroke="#4f46e5"
                  strokeWidth={2.2}
                  fill="url(#gradOrdered)"
                />
                <Area
                  type="monotone"
                  dataKey="Delivered"
                  stroke="#10b981"
                  strokeWidth={2.2}
                  fill="url(#gradDelivered)"
                />
                <Area
                  type="monotone"
                  dataKey="Returned"
                  stroke="#f43f5e"
                  strokeWidth={2}
                  fill="url(#gradReturned)"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* 2. Order Pipeline Breakdown (Donut) */}
      <section className="xl:col-span-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
            <PieChartIcon className="size-4.5" strokeWidth={2} />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Order Pipeline Breakdown
            </h3>
            <p className="text-xs text-slate-500">
              Status distribution in {analytics.range.toUpperCase()}
            </p>
          </div>
        </div>

        <div className="relative h-52 w-full">
          {!mounted ? (
            <div className="h-full w-full rounded-xl bg-slate-50 animate-pulse" />
          ) : pipelineData.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-500">
              No orders in this window.
            </div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                <PieChart>
                  <Pie
                    data={pipelineData}
                    dataKey="count"
                    nameKey="label"
                    innerRadius={56}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {pipelineData.map((entry) => (
                      <Cell
                        key={entry.status}
                        fill={PIPELINE_COLORS[entry.status] ?? "#64748b"}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip isCurrency={false} />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
                  {pipelineTotal}
                </span>
                <span className="text-[11px] font-medium text-slate-500">
                  Total Orders
                </span>
              </div>
            </>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5 text-xs">
          {analytics.pipeline.map((p) => (
            <Link
              key={p.status}
              href={`/orders?status=${encodeURIComponent(p.status)}`}
              className="flex items-center justify-between rounded-lg px-2 py-1 hover:bg-slate-50"
            >
              <span className="flex items-center gap-1.5 text-slate-600">
                <span
                  className="size-2.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: PIPELINE_COLORS[p.status] ?? "#64748b",
                  }}
                />
                <span className="truncate">{p.label}</span>
              </span>
              <strong className="text-slate-900 tabular-nums">{p.count}</strong>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. Courier Performance Comparison */}
      <section className="xl:col-span-6 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Truck className="size-4.5" strokeWidth={2} />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Courier Performance Comparison
              </h3>
              <p className="text-xs text-slate-500">
                Steadfast, Pathao, RedX &amp; Manual delivery outcomes
              </p>
            </div>
          </div>
        </div>

        <div className="h-64 w-full">
          {!mounted ? (
            <div className="h-full w-full rounded-xl bg-slate-50 animate-pulse" />
          ) : courierData.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-500">
              No courier dispatches recorded in this window yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
              <BarChart
                data={courierData}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                  width={36}
                />
                <Tooltip content={<ChartTooltip isCurrency={false} />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Delivered" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="InTransit" name="In Transit" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Returned" fill="#f43f5e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {analytics.couriers.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {analytics.couriers.map((c) => (
              <div
                key={c.courierName}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs"
              >
                <span className="font-semibold text-slate-800">
                  {c.courierName}
                </span>
                <span className="font-bold text-emerald-700 tabular-nums">
                  {c.successRatePct}% success
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. City & Zone Demand + Return Risk */}
      <section className="xl:col-span-6 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <MapPin className="size-4.5" strokeWidth={2} />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                City &amp; Zone Demand + Return Risk
              </h3>
              <p className="text-xs text-slate-500">
                Inside Dhaka ({analytics.dhakaVsOutside.insideDhakaOrders}) vs Outside Dhaka ({analytics.dhakaVsOutside.outsideDhakaOrders})
              </p>
            </div>
          </div>
        </div>

        <div className="h-56 w-full">
          {!mounted ? (
            <div className="h-full w-full rounded-xl bg-slate-50 animate-pulse" />
          ) : cityData.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-500">
              No city demand data yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
              <BarChart
                data={cityData}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="city"
                  width={90}
                  tick={{ fontSize: 11, fill: "#334155" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartTooltip isCurrency={false} />} />
                <Bar dataKey="Orders" fill="#4f46e5" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {analytics.cities.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {analytics.cities.slice(0, 5).map((c) => (
              <span
                key={c.city}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                  c.returnRatePct >= 20
                    ? "border-rose-200 bg-rose-50 text-rose-700"
                    : "border-slate-200 bg-slate-50 text-slate-700",
                )}
              >
                <span>{c.city}</span>
                <span className="tabular-nums">{c.returnRatePct}% return</span>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* 5. Size & Category Velocity Card */}
      <section className="xl:col-span-6 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <CheckCircle2 className="size-4.5" strokeWidth={2} />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Size &amp; Category Velocity
              </h3>
              <p className="text-xs text-slate-500">
                Fast-moving garment sizes &amp; category revenue share
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              By Size (Units Sold &amp; Stock)
            </p>
            {analytics.sizes.length === 0 ? (
              <p className="text-xs text-slate-500">No size data yet.</p>
            ) : (
              analytics.sizes.slice(0, 6).map((sz) => {
                const pct = Math.round((sz.unitsSold / maxSizeUnits) * 100);
                return (
                  <div key={sz.size} className="space-y-1">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="font-bold text-slate-800">{sz.size}</span>
                      <span className="text-slate-500">
                        <strong className="text-slate-900">{sz.unitsSold}</strong> sold ·{" "}
                        <span
                          className={
                            sz.currentStock <= 5
                              ? "font-bold text-rose-600"
                              : "text-slate-600"
                          }
                        >
                          {sz.currentStock} in stock
                        </span>
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500"
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Top Categories
            </p>
            {analytics.categories.length === 0 ? (
              <p className="text-xs text-slate-500">
                No category sales in this period.
              </p>
            ) : (
              <div className="space-y-2">
                {analytics.categories.slice(0, 5).map((cat) => (
                  <div
                    key={cat.categoryId}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-slate-900">
                        {cat.categoryName}
                      </p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {cat.unitsSold} units · {cat.orderCount} orders
                      </p>
                    </div>
                    <strong className="text-indigo-700 tabular-nums shrink-0">
                      {formatBdtPaisa(cat.revenuePaisa)}
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 6. Marketing / UTM ROI Chart */}
      <section className="xl:col-span-6 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <Megaphone className="size-4.5" strokeWidth={2} />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Marketing &amp; UTM ROI
              </h3>
              <p className="text-xs text-slate-500">
                Delivered revenue (৳) &amp; order volume by traffic source
              </p>
            </div>
          </div>
          <Link
            href="/marketing?tab=campaigns"
            className="text-xs font-semibold text-indigo-600 hover:underline"
          >
            Attribution
          </Link>
        </div>

        <div className="h-56 w-full">
          {!mounted ? (
            <div className="h-full w-full rounded-xl bg-slate-50 animate-pulse" />
          ) : campaignData.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-500">
              No campaign attribution data yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
              <BarChart
                data={campaignData}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="source"
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatShortBdt}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip content={<ChartTooltip isCurrency />} />
                <Bar
                  dataKey="DeliveredRevenue"
                  name="Delivered Revenue"
                  fill="#10b981"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {analytics.campaigns.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {analytics.campaigns.map((c) => (
              <span
                key={c.source}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700"
              >
                <span className="capitalize">{c.source}</span>
                <span className="text-slate-400">·</span>
                <span className="tabular-nums">{c.orders} orders</span>
                <span className="text-emerald-700 tabular-nums">
                  ({c.deliveryRatePct}% del.)
                </span>
              </span>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function LowStockRunwayBanner({
  analytics,
}: {
  analytics: AdminAnalyticsOverviewDto;
}) {
  if (analytics.lowStockRunway.length === 0) return null;
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-xs">
      <div className="flex items-center gap-2 text-amber-800">
        <Clock className="size-4 shrink-0" strokeWidth={2} />
        <span>
          <strong>{analytics.lowStockRunway.length}</strong> SKU variant(s) are
          below threshold or under 14 days stock runway.
        </span>
      </div>
      <Link
        href="/inventory?lowStock=true"
        className="font-bold text-amber-900 underline underline-offset-4 shrink-0"
      >
        Review Inventory
      </Link>
    </div>
  );
}
