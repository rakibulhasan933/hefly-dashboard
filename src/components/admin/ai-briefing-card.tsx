"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Printer,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { useAdminCommand } from "@/components/admin/admin-command-context";
import { Button } from "@/components/ui/button";
import { AdminApiError, adminApiFetch } from "@/lib/api";
import {
  formatBdtPaisa,
  type AdminAiBriefingDto,
  type AdminAiDigestDto,
  type AdminSettingsPayload,
} from "@/lib/contracts";
import { cn } from "@/lib/utils";

export function AiBriefingCard({
  onPrintDigest,
}: {
  onPrintDigest?: (
    digest: AdminAiDigestDto,
    settings: AdminSettingsPayload | null,
  ) => void;
}) {
  const { openCopilot, range, month } = useAdminCommand();
  const [briefing, setBriefing] = React.useState<AdminAiBriefingDto | null>(
    null,
  );
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [exportingPdf, setExportingPdf] = React.useState(false);

  const handlePrintDigestPdf = async () => {
    setExportingPdf(true);
    try {
      const qs = new URLSearchParams({ range });
      if (range === "month") qs.set("month", month);
      const [digest, settings] = await Promise.all([
        adminApiFetch<AdminAiDigestDto>(`/reports/ai-digest?${qs.toString()}`),
        adminApiFetch<AdminSettingsPayload>("/settings").catch(() => null),
      ]);
      if (onPrintDigest) {
        onPrintDigest(digest, settings);
      }
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Could not prepare AI Digest print sheet.",
      );
    } finally {
      setExportingPdf(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const data = await adminApiFetch<AdminAiBriefingDto>(
        "/ai/briefing?refresh=true",
      );
      setBriefing(data);
      toast.success("Executive briefing refreshed.");
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Could not load AI briefing.",
      );
    } finally {
      setRefreshing(false);
    }
  };

  React.useEffect(() => {
    let active = true;
    adminApiFetch<AdminAiBriefingDto>("/ai/briefing")
      .then((data) => {
        if (active) setBriefing(data);
      })
      .catch((err) => {
        if (active) {
          toast.error(
            err instanceof AdminApiError
              ? err.message
              : "Could not load AI briefing.",
          );
        }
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
      <div className="rounded-2xl border border-indigo-200/70 bg-gradient-to-br from-indigo-50/80 via-white to-violet-50/60 p-5 shadow-sm animate-pulse">
        <div className="h-5 w-48 rounded-lg bg-indigo-100" />
        <div className="mt-3 h-7 w-2/3 rounded-lg bg-slate-200/70" />
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="h-20 rounded-xl bg-white/80" />
          <div className="h-20 rounded-xl bg-white/80" />
          <div className="h-20 rounded-xl bg-white/80" />
        </div>
      </div>
    );
  }

  if (!briefing) return null;

  return (
    <section className="relative overflow-hidden rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/90 via-white to-violet-50/80 p-5 sm:p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-1 text-[11px] font-bold text-white shadow-2xs">
              <Sparkles className="size-3" strokeWidth={2} />
              <span>AI Executive Briefing</span>
            </span>
            <span
              className={cn(
                "rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                briefing.aiPowered
                  ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-600",
              )}
            >
              {briefing.aiPowered ? "Vercel AI SDK" : "Live Store Rules"}
            </span>
            <span className="text-[11px] text-slate-500">
              24h: {briefing.metrics.orders24h} orders (
              {formatBdtPaisa(briefing.metrics.revenue24hPaisa)})
            </span>
          </div>

          <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900">
            {briefing.headline}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={exportingPdf}
            onClick={() => void handlePrintDigestPdf()}
          >
            {exportingPdf ? (
              <Loader2 className="size-3.5 animate-spin" strokeWidth={2} />
            ) : (
              <Printer className="size-3.5" strokeWidth={1.9} />
            )}
            <span>Print / Save Digest PDF</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={refreshing}
            onClick={() => void handleRefresh()}
          >
            <RefreshCw
              className={cn("size-3.5", refreshing && "animate-spin")}
              strokeWidth={2}
            />
            <span>Refresh</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => openCopilot("Give me today's detailed operational briefing and action plan")}
            className="bg-indigo-600 hover:bg-indigo-700"
          >
            <span>Deep Dive</span>
            <ArrowRight className="size-3.5" strokeWidth={2} />
          </Button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        {/* Highlights */}
        <div className="rounded-xl border border-emerald-200/70 bg-white/90 p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
            <TrendingUp className="size-3.5" strokeWidth={2} />
            <span>Key Highlights</span>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-700">
            {briefing.highlights.map((item, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <CheckCircle2
                  className="mt-0.5 size-3.5 shrink-0 text-emerald-600"
                  strokeWidth={2}
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Warnings */}
        <div className="rounded-xl border border-amber-200/70 bg-white/90 p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700">
            <AlertTriangle className="size-3.5" strokeWidth={2} />
            <span>Watchouts &amp; Alerts</span>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-700">
            {briefing.warnings.map((item, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-amber-500" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Recommended Actions */}
        <div className="rounded-xl border border-indigo-200/70 bg-white/90 p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-700">
            <Sparkles className="size-3.5" strokeWidth={2} />
            <span>Recommended Actions</span>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-700">
            {briefing.recommendedActions.map((item, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <ArrowRight
                  className="mt-0.5 size-3.5 shrink-0 text-indigo-600"
                  strokeWidth={2}
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
