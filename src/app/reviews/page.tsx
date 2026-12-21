"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Loader2, ShieldCheck, Star, X } from "lucide-react";
import { toast } from "sonner";
import { AdminApiError, adminApiFetch } from "@/lib/api";
import {
  REVIEW_STATUSES,
  type AdminReviewDto,
  type PaginationMeta,
} from "@/lib/contracts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function ReviewsPage() {
  const [items, setItems] = useState<AdminReviewDto[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);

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
          <h1 className="text-xl font-extrabold uppercase tracking-tight">
            Reviews Moderation
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {meta.total} total reviews · Approved reviews feed Customer Voices
          </p>
        </div>

        <div className="w-full sm:w-52">
          <Select
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v || "all");
              setPage(1);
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

      <div className="border border-border bg-white divide-y divide-border">
        {loading ? (
          <div className="flex items-center justify-center py-12 text-xs text-muted-foreground gap-2">
            <Loader2 className="size-4 animate-spin" strokeWidth={2} />
            <span>Loading reviews...</span>
          </div>
        ) : items.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">
            No reviews found for this filter.
          </div>
        ) : (
          items.map((rev) => {
            const isBusy = busyId === rev.id;
            return (
              <div
                key={rev.id}
                className="p-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm">{rev.productName}</span>
                    <Badge variant="outline" className="uppercase">
                      {rev.status}
                    </Badge>
                    {rev.isVerifiedPurchase && (
                      <Badge variant="outline">
                        <ShieldCheck className="size-3" strokeWidth={1.9} />
                        Verified Buyer
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <div className="flex items-center gap-0.5 text-foreground">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`size-3.5 ${
                            i < rev.rating
                              ? "fill-foreground text-foreground"
                              : "text-muted-foreground"
                          }`}
                          strokeWidth={1.9}
                        />
                      ))}
                    </div>
                    <span className="font-bold">{rev.reviewerName}</span>
                    <span className="text-muted-foreground">
                      {new Date(rev.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-foreground">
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

      {meta.totalPages > 1 && (
        <div className="flex items-center justify-between border border-border bg-white px-4 py-2.5 text-xs">
          <span className="text-muted-foreground">
            Page {meta.page} of {meta.totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
