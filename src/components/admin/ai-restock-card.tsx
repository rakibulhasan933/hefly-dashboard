"use client";

import * as React from "react";
import Link from "next/link";
import { Boxes, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AdminApiError, adminApiFetch } from "@/lib/api";
import type { AdminAiRestockDto } from "@/lib/contracts";
import { cn } from "@/lib/utils";

export function AiRestockCard() {
  const [data, setData] = React.useState<AdminAiRestockDto | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await adminApiFetch<AdminAiRestockDto>(
        "/ai/restock?refresh=true",
      );
      setData(res);
      toast.success("Restock forecast updated.");
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Could not load restock forecast.",
      );
    } finally {
      setRefreshing(false);
    }
  };

  React.useEffect(() => {
    let active = true;
    adminApiFetch<AdminAiRestockDto>("/ai/restock")
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          toast.error(
            err instanceof AdminApiError
              ? err.message
              : "Could not load restock forecast.",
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

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex size-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Boxes className="size-4" strokeWidth={2} />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                AI Smart Restock &amp; Demand Forecast
              </h3>
              <p className="text-xs text-slate-500">
                30-day SKU velocity, days-left runway &amp; reorder quantities
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {data && (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                data.aiPowered
                  ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-slate-50 text-slate-600",
              )}
            >
              <Sparkles className="size-3" strokeWidth={2} />
              <span>{data.aiPowered ? "AI Forecast" : "Velocity Rules"}</span>
            </span>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={refreshing || loading}
            onClick={() => void handleRefresh()}
          >
            <RefreshCw
              className={cn("size-3.5", refreshing && "animate-spin")}
              strokeWidth={2}
            />
            <span>Refresh</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href="/inventory?lowStock=true" />}
          >
            Adjust Stock
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-8 justify-center text-xs text-slate-500">
          <Loader2 className="size-4 animate-spin text-indigo-600" />
          <span>Calculating 30-day SKU runway...</span>
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
          {data?.summary || "All active variants have healthy 3-week stock coverage."}
        </div>
      ) : (
        <>
          <p className="rounded-xl border border-slate-200/70 bg-slate-50/80 px-3.5 py-2.5 text-xs text-slate-700">
            {data.summary}
          </p>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {data.items.slice(0, 6).map((item) => {
              const priorityClasses =
                item.priority === "URGENT"
                  ? "bg-rose-50 text-rose-700 border-rose-200"
                  : item.priority === "SOON"
                    ? "bg-amber-50 text-amber-700 border-amber-200"
                    : "bg-blue-50 text-blue-700 border-blue-200";
              return (
                <Link
                  key={item.variantId}
                  href={`/products/${item.productId}`}
                  className="rounded-xl border border-slate-200/80 bg-white p-3.5 transition-all hover:border-indigo-300 hover:shadow-xs space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900">
                        {item.productName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {item.size} / {item.colour} · {item.sku}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-[10px] font-bold shrink-0",
                        priorityClasses,
                      )}
                    >
                      {item.priority}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100 tabular-nums">
                    <span className="text-slate-600">
                      Stock: <strong className="text-slate-900">{item.currentStock}</strong>
                      {item.daysLeft !== null && (
                        <> · <strong className="text-rose-600">{item.daysLeft}d</strong> left</>
                      )}
                    </span>
                    <span className="font-bold text-indigo-700">
                      Order +{item.recommendedReorderQty}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-500 line-clamp-2">
                    {item.reason}
                  </p>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
