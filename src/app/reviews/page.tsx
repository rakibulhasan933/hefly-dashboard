"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Loader2, ShieldCheck, Star, X } from "lucide-react";
import { toast } from "sonner";
import { AdminApiError, adminApiFetch } from "@/lib/api";
import {
  REVIEW_STATUSES,
  type AdminReviewDto,
  type PaginationMeta,
} from "@/lib/contracts";
import { EntityStatusPill } from "@/components/admin/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

function ReviewsContent() {
  const router = useRouter();
  const sp = useSearchParams();
  const statusFilter = sp.get("status") || "all";
  const page = Math.max(1, Number.parseInt(sp.get("page") || "1", 10) || 1);

  const [items, setItems] = useState<AdminReviewDto[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const pushQuery = useCallback(
    (next: { status?: string; page?: number }) => {
      const qs = new URLSearchParams(sp.toString());
      if (next.status !== undefined) {
        if (next.status && next.status !== "all") qs.set("status", next.status);
        else qs.delete("status");
      }
      if (next.page !== undefined) {
        if (next.page > 1) qs.set("page", String(next.page));
        else qs.delete("page");
      }
      const s = qs.toString();
      router.push(s ? `/reviews?${s}` : "/reviews");
    },
    [router, sp],
  );

  const fetchReviews = useCallback(async () => {
    const sp = new URLSearchParams();
    sp.set("page", String(page));
    sp.set("limit", "20");
    if (statusFilter !== "all") sp.set("status", statusFilter);
    return adminApiFetch<{
      items: AdminReviewDto[];
      meta: PaginationMeta;
    }>(`/reviews?${sp.toString()}`);
  }, [page, statusFilter]);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchReviews();
      setItems(res.items);
      setMeta(res.meta);
    } catch (err) {
      toast.error(
        err instanceof AdminApiError ? err.message : "Failed to load reviews.",
      );
    } finally {
      setLoading(false);
    }
  }, [fetchReviews]);

  useEffect(() => {
    let active = true;
    fetchReviews()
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
              : "Failed to load reviews.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchReviews]);

  async function moderate(id: string, status: "approved" | "rejected") {
    setBusyId(id);
    try {
      await adminApiFetch(`/reviews/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      toast.success(
        status === "approved"
          ? "Review approved for storefront display."
          : "Review rejected.",
      );
      await loadReviews();
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Failed to moderate review.",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Feedback
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Reviews Moderation
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {meta.total} total reviews · Approved reviews feed Customer Voices
          </p>
        </div>

        <div className="w-full sm:w-52">
          <Select
            value={statusFilter}
            onValueChange={(v) => {
              pushQuery({ status: v || "all", page: 1 });
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {REVIEW_STATUSES.map((st) => (
                <SelectItem key={st} value={st}>
                  {st.toUpperCase()}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm divide-y divide-slate-100 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12 text-xs text-slate-500 gap-2">
            <Loader2 className="size-4 animate-spin text-indigo-600" strokeWidth={2} />
            <span>Loading reviews...</span>
          </div>
        ) : items.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No reviews found for this filter.
          </div>
        ) : (
          items.map((rev) => {
            const isBusy = busyId === rev.id;
            return (
              <div
                key={rev.id}
                className="p-4 sm:p-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">{rev.productName}</span>
                    <EntityStatusPill status={rev.status} />
                    {rev.isVerifiedPurchase && (
                      <Badge variant="info">
                        <ShieldCheck className="size-3" strokeWidth={1.9} />
                        Verified Buyer
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <div className="flex items-center gap-0.5 text-amber-500">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`size-3.5 ${
                            i < rev.rating
                              ? "fill-amber-400 text-amber-500"
                              : "text-slate-200"
                          }`}
                          strokeWidth={1.9}
                        />
                      ))}
                    </div>
                    <span className="font-bold text-slate-800">{rev.reviewerName}</span>
                    <span className="text-slate-400">
                      {new Date(rev.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-700">
                    {rev.text}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    disabled={isBusy || rev.status === "approved"}
                    onClick={() => void moderate(rev.id, "approved")}
                  >
                    {isBusy ? (
                      <Loader2 className="size-3.5 animate-spin" strokeWidth={2} />
                    ) : (
                      <Check className="size-3.5" strokeWidth={2} />
                    )}
                    <span>Approve</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isBusy || rev.status === "rejected"}
                    onClick={() => void moderate(rev.id, "rejected")}
                  >
                    <X className="size-3.5" strokeWidth={2} />
                    <span>Reject</span>
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <Pagination
        page={meta.page}
        limit={meta.limit}
        total={meta.total}
        totalPages={meta.totalPages}
        onPageChange={(targetPage) => pushQuery({ page: targetPage })}
      />
    </div>
  );
}

export default function ReviewsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-muted-foreground">
          Loading reviews...
        </div>
      }
    >
      <ReviewsContent />
    </Suspense>
  );
}
