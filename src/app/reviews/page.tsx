"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  Edit3,
  Eye,
  EyeOff,
  Loader2,
  MapPin,
  Pin,
  Plus,
  ShieldCheck,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { ImageUploader } from "@/components/admin/image-uploader";
import { EntityStatusPill } from "@/components/admin/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Pagination } from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { AdminApiError, adminApiFetch } from "@/lib/api";
import {
  REVIEW_SOURCES,
  REVIEW_STATUSES,
  type AdminProductDto,
  type AdminReviewDto,
  type PaginationMeta,
  type ReviewSource,
  type ReviewStatus,
} from "@/lib/contracts";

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
  const [products, setProducts] = useState<AdminProductDto[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingReview, setEditingReview] = useState<AdminReviewDto | null>(
    null,
  );
  const [formProductId, setFormProductId] = useState("");
  const [formName, setFormName] = useState("");
  const [formCity, setFormCity] = useState("");
  const [formRating, setFormRating] = useState(5);
  const [formSource, setFormSource] = useState<ReviewSource>("facebook");
  const [formStatus, setFormStatus] = useState<ReviewStatus>("published");
  const [formPinned, setFormPinned] = useState(false);
  const [formVerified, setFormVerified] = useState(true);
  const [formDate, setFormDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [formText, setFormText] = useState("");
  const [formImages, setFormImages] = useState<string[]>([]);
  const [uploadSlotUrl, setUploadSlotUrl] = useState("");
  const [savingForm, setSavingForm] = useState(false);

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

  async function moderate(
    id: string,
    patch: {
      status?: ReviewStatus;
      isPinned?: boolean;
      isVerifiedPurchase?: boolean;
    },
    successMsg: string,
  ) {
    setBusyId(id);
    try {
      await adminApiFetch(`/reviews/${id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      toast.success(successMsg);
      await loadReviews();
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Failed to update review.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Delete this review permanently?")) return;
    setBusyId(id);
    try {
      await adminApiFetch(`/reviews/${id}`, { method: "DELETE" });
      toast.success("Review deleted.");
      await loadReviews();
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Failed to delete review.",
      );
    } finally {
      setBusyId(null);
    }
  }

  const ensureProductsLoaded = async () => {
    if (products.length > 0) return products;
    try {
      const res = await adminApiFetch<{
        items: AdminProductDto[];
        meta: PaginationMeta;
      }>("/products?limit=100");
      setProducts(res.items ?? []);
      return res.items ?? [];
    } catch {
      return [];
    }
  };

  const openAddModal = async () => {
    const list = await ensureProductsLoaded();
    setEditingReview(null);
    setFormProductId(list[0]?.id ?? "");
    setFormName("");
    setFormCity("");
    setFormRating(5);
    setFormSource("facebook");
    setFormStatus("published");
    setFormPinned(false);
    setFormVerified(true);
    setFormDate(new Date().toISOString().slice(0, 10));
    setFormText("");
    setFormImages([]);
    setUploadSlotUrl("");
    setModalOpen(true);
  };

  const openEditModal = async (rev: AdminReviewDto) => {
    await ensureProductsLoaded();
    setEditingReview(rev);
    setFormProductId(rev.productId);
    setFormName(rev.reviewerName);
    setFormCity(rev.customerCity ?? "");
    setFormRating(rev.rating);
    setFormSource(rev.source ?? "website");
    setFormStatus(rev.status);
    setFormPinned(rev.isPinned);
    setFormVerified(rev.isVerifiedPurchase);
    setFormDate((rev.reviewedAt || rev.createdAt).slice(0, 10));
    setFormText(rev.text);
    setFormImages(rev.imageUrls ?? []);
    setUploadSlotUrl("");
    setModalOpen(true);
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formProductId) {
      toast.error("Select a product.");
      return;
    }
    setSavingForm(true);
    try {
      const payload = {
        productId: formProductId,
        reviewerName: formName.trim(),
        customerCity: formCity.trim() || null,
        rating: formRating,
        source: formSource,
        status: formStatus,
        isPinned: formPinned,
        isVerifiedPurchase: formVerified,
        reviewedAt: new Date(`${formDate}T12:00:00.000+06:00`).toISOString(),
        text: formText.trim(),
        imageUrls: formImages,
      };
      if (editingReview) {
        await adminApiFetch(`/reviews/${editingReview.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        toast.success("Review updated.");
      } else {
        await adminApiFetch("/reviews", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success("Review created.");
      }
      setModalOpen(false);
      await loadReviews();
    } catch (err) {
      toast.error(
        err instanceof AdminApiError ? err.message : "Could not save review.",
      );
    } finally {
      setSavingForm(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Feedback
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Reviews Management
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {meta.total} total reviews · Published reviews display on product pages
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-44">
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
          <Button type="button" onClick={() => void openAddModal()}>
            <Plus className="size-4" />
            <span>Add Review</span>
          </Button>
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
                    {rev.source && (
                      <Badge variant="secondary" className="uppercase text-[10px]">
                        {rev.source}
                      </Badge>
                    )}
                    {rev.isPinned && (
                      <Badge className="bg-indigo-100 text-indigo-800 text-[10px]">
                        <Pin className="size-3" />
                        Pinned
                      </Badge>
                    )}
                    {rev.isVerifiedPurchase && (
                      <Badge variant="info">
                        <ShieldCheck className="size-3" strokeWidth={1.9} />
                        Verified Buyer
                      </Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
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
                    {rev.customerCity && (
                      <span className="inline-flex items-center gap-0.5 text-slate-500">
                        <MapPin className="size-3" />
                        {rev.customerCity}
                      </span>
                    )}
                    <span className="text-slate-400">
                      {new Date(rev.reviewedAt || rev.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-700">
                    {rev.text}
                  </p>

                  {rev.imageUrls?.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {rev.imageUrls.map((url, idx) => (
                        <img
                          key={idx}
                          src={url}
                          alt={`Review photo ${idx + 1}`}
                          className="size-14 rounded-lg border border-slate-200 object-cover"
                        />
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <Button
                    type="button"
                    size="xs"
                    disabled={isBusy}
                    variant={
                      rev.status === "published" || rev.status === "approved"
                        ? "outline"
                        : "default"
                    }
                    onClick={() =>
                      void moderate(
                        rev.id,
                        {
                          status:
                            rev.status === "published" ||
                            rev.status === "approved"
                              ? "hidden"
                              : "published",
                        },
                        rev.status === "published" || rev.status === "approved"
                          ? "Review hidden from storefront."
                          : "Review published.",
                      )
                    }
                  >
                    {rev.status === "published" || rev.status === "approved" ? (
                      <>
                        <EyeOff className="size-3.5" />
                        <span>Hide</span>
                      </>
                    ) : (
                      <>
                        <Eye className="size-3.5" />
                        <span>Publish</span>
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    variant={rev.isPinned ? "default" : "outline"}
                    disabled={isBusy}
                    onClick={() =>
                      void moderate(
                        rev.id,
                        { isPinned: !rev.isPinned },
                        rev.isPinned ? "Unpinned." : "Pinned to top.",
                      )
                    }
                  >
                    <Pin className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={isBusy}
                    onClick={() => void openEditModal(rev)}
                  >
                    <Edit3 className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={isBusy}
                    onClick={() => void handleDelete(rev.id)}
                  >
                    <Trash2 className="size-3.5 text-rose-600" />
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={isBusy || rev.status === "rejected"}
                    onClick={() =>
                      void moderate(
                        rev.id,
                        { status: "rejected" },
                        "Review rejected.",
                      )
                    }
                  >
                    <X className="size-3.5" />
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

      {/* Add / Edit Review Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingReview ? "Edit Customer Review" : "Add Customer Review"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveReview} className="space-y-3.5 text-xs">
            <div>
              <Label>Product *</Label>
              <Select
                value={formProductId}
                onValueChange={(v) => setFormProductId(v || "")}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Choose product" />
                </SelectTrigger>
                <SelectContent>
                  {products.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Reviewer Name *</Label>
                <Input
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Customer City</Label>
                <Input
                  value={formCity}
                  onChange={(e) => setFormCity(e.target.value)}
                  placeholder="Dhaka, Chattogram..."
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Source</Label>
                <Select
                  value={formSource}
                  onValueChange={(v) => setFormSource(v as ReviewSource)}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {REVIEW_SOURCES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s.toUpperCase()}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Review Date</Label>
                <Input
                  type="date"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>
            <div>
              <Label>Rating</Label>
              <div className="mt-1 flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setFormRating(star)}
                    className="p-1"
                  >
                    <Star
                      className={`size-5 ${
                        star <= formRating
                          ? "fill-amber-400 text-amber-500"
                          : "text-slate-200"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Label>Review Text *</Label>
              <Textarea
                required
                value={formText}
                onChange={(e) => setFormText(e.target.value)}
                placeholder="Write customer feedback..."
                className="mt-1"
              />
            </div>

            <div className="space-y-2 rounded-xl border border-slate-200 p-3">
              <ImageUploader
                folder="misc"
                label="Upload Review Photo (max 6)"
                value={uploadSlotUrl}
                onChange={(url) => {
                  if (url && formImages.length < 6) {
                    setFormImages((prev) => [...prev, url]);
                    setUploadSlotUrl("");
                  }
                }}
              />
              {formImages.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {formImages.map((u, idx) => (
                    <div key={idx} className="relative">
                      <img
                        src={u}
                        alt={`Review upload ${idx + 1}`}
                        className="size-14 rounded-lg border object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setFormImages((prev) =>
                            prev.filter((_, i) => i !== idx),
                          )
                        }
                        className="absolute -top-1.5 -right-1.5 rounded-full bg-rose-600 p-0.5 text-white"
                      >
                        <X className="size-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <label className="flex items-center gap-2 font-semibold">
                <Checkbox
                  checked={formVerified}
                  onCheckedChange={(c) => setFormVerified(Boolean(c))}
                />
                <span>Verified</span>
              </label>
              <label className="flex items-center gap-2 font-semibold">
                <Checkbox
                  checked={formPinned}
                  onCheckedChange={(c) => setFormPinned(Boolean(c))}
                />
                <span>Pin Top</span>
              </label>
              <Select
                value={formStatus}
                onValueChange={(v) => setFormStatus(v as ReviewStatus)}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REVIEW_STATUSES.map((st) => (
                    <SelectItem key={st} value={st}>
                      {st.toUpperCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingForm}>
                {savingForm && <Loader2 className="size-4 animate-spin" />}
                <span>
                  <Check className="mr-1 inline size-3.5" />
                  {editingReview ? "Save Changes" : "Save Review"}
                </span>
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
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
