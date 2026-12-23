"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { AdminApiError, adminApiFetch } from "@/lib/api";
import {
  COUPON_TYPES,
  formatBdtPaisa,
  type AdminCouponDto,
  type AdminCouponsResponseDto,
  type CouponType,
  type PaginationMeta,
} from "@/lib/contracts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Pagination } from "@/components/ui/pagination";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

const couponFormSchema = z.object({
  code: z.string().trim().min(2, "Code must be at least 2 characters").max(40),
  type: z.enum(COUPON_TYPES),
  valueInput: z.coerce.number().min(0),
  minSubtotalTaka: z.coerce.number().min(0).default(0),
  maxDiscountTaka: z.string().optional(),
  usageLimit: z.string().optional(),
  perCustomerLimit: z.string().optional(),
  startsAt: z.string().optional(),
  endsAt: z.string().optional(),
  isActive: z.boolean().default(true),
});

type CouponFormValues = z.infer<typeof couponFormSchema>;

function toDatetimeLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const offsetMs = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offsetMs).toISOString().slice(0, 16);
}

function CouponsContent() {
  const router = useRouter();
  const sp = useSearchParams();
  const pageParam = Math.max(1, Number.parseInt(sp.get("page") || "1", 10) || 1);

  const [coupons, setCoupons] = useState<AdminCouponDto[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdminCouponDto | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const form = useForm<CouponFormValues>({
    resolver: zodResolver(couponFormSchema) as never,
    defaultValues: {
      code: "",
      type: "percent",
      valueInput: 10,
      minSubtotalTaka: 0,
      maxDiscountTaka: "",
      usageLimit: "",
      perCustomerLimit: "",
      startsAt: "",
      endsAt: "",
      isActive: true,
    },
  });

  const loadCoupons = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApiFetch<AdminCouponsResponseDto>(
        `/coupons?page=${pageParam}&limit=20`,
      );
      setCoupons(res.items ?? []);
      setMeta(res.meta);
    } catch (err) {
      toast.error(
        err instanceof AdminApiError ? err.message : "Failed to load coupons.",
      );
    } finally {
      setLoading(false);
    }
  }, [pageParam]);

  useEffect(() => {
    void loadCoupons();
  }, [loadCoupons]);

  function setPage(targetPage: number) {
    const qs = new URLSearchParams(sp.toString());
    if (targetPage > 1) qs.set("page", String(targetPage));
    else qs.delete("page");
    const s = qs.toString();
    router.push(s ? `/coupons?${s}` : "/coupons");
  }

  function openCreate() {
    setEditing(null);
    form.reset({
      code: "",
      type: "percent",
      valueInput: 10,
      minSubtotalTaka: 0,
      maxDiscountTaka: "",
      usageLimit: "",
      perCustomerLimit: "",
      startsAt: "",
      endsAt: "",
      isActive: true,
    });
    setDialogOpen(true);
  }

  function openEdit(c: AdminCouponDto) {
    setEditing(c);
    form.reset({
      code: c.code,
      type: c.type,
      valueInput:
        c.type === "fixed" ? Math.round(c.value / 100) : c.value,
      minSubtotalTaka: Math.round(c.minSubtotal / 100),
      maxDiscountTaka:
        c.maxDiscount !== null ? String(Math.round(c.maxDiscount / 100)) : "",
      usageLimit: c.usageLimit !== null ? String(c.usageLimit) : "",
      perCustomerLimit:
        c.perCustomerLimit !== null ? String(c.perCustomerLimit) : "",
      startsAt: toDatetimeLocal(c.startsAt),
      endsAt: toDatetimeLocal(c.endsAt),
      isActive: c.isActive,
    });
    setDialogOpen(true);
  }

  async function onSubmit(values: CouponFormValues) {
    let backendValue = 1;
    if (values.type === "percent") {
      backendValue = Math.round(values.valueInput);
      if (backendValue < 1 || backendValue > 100) {
        toast.error("Percent discount must be between 1 and 100.");
        return;
      }
    } else if (values.type === "fixed") {
      backendValue = Math.round(values.valueInput * 100);
      if (backendValue <= 0) {
        toast.error("Fixed discount must be greater than 0 ৳.");
        return;
      }
    }

    const maxDiscount =
      values.maxDiscountTaka && Number(values.maxDiscountTaka) > 0
        ? Math.round(Number(values.maxDiscountTaka) * 100)
        : null;
    const usageLimit =
      values.usageLimit && Number(values.usageLimit) > 0
        ? Math.round(Number(values.usageLimit))
        : null;
    const perCustomerLimit =
      values.perCustomerLimit && Number(values.perCustomerLimit) > 0
        ? Math.round(Number(values.perCustomerLimit))
        : null;

    const payload = {
      code: values.code.trim().toUpperCase(),
      type: values.type,
      value: backendValue,
      minSubtotal: Math.round(values.minSubtotalTaka * 100),
      maxDiscount,
      usageLimit,
      perCustomerLimit,
      startsAt: values.startsAt
        ? new Date(values.startsAt).toISOString()
        : null,
      endsAt: values.endsAt ? new Date(values.endsAt).toISOString() : null,
      isActive: values.isActive,
    };

    setSaving(true);
    try {
      if (editing) {
        await adminApiFetch(`/coupons/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        toast.success("Coupon updated.");
      } else {
        await adminApiFetch("/coupons", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success("Coupon created.");
      }
      setDialogOpen(false);
      await loadCoupons();
    } catch (err) {
      toast.error(
        err instanceof AdminApiError ? err.message : "Failed to save coupon.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(c: AdminCouponDto) {
    setBusyId(c.id);
    try {
      await adminApiFetch(`/coupons/${c.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !c.isActive }),
      });
      toast.success(c.isActive ? "Coupon paused." : "Coupon activated.");
      await loadCoupons();
    } catch (err) {
      toast.error(
        err instanceof AdminApiError ? err.message : "Failed to update coupon.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function deleteCoupon(c: AdminCouponDto) {
    if (!window.confirm(`Delete coupon "${c.code}"?`)) return;
    setBusyId(c.id);
    try {
      await adminApiFetch(`/coupons/${c.id}`, { method: "DELETE" });
      toast.success("Coupon deleted.");
      await loadCoupons();
    } catch (err) {
      toast.error(
        err instanceof AdminApiError ? err.message : "Failed to delete coupon.",
      );
    } finally {
      setBusyId(null);
    }
  }

  const watchedType = form.watch("type");

  function formatCouponBenefit(c: AdminCouponDto) {
    if (c.type === "percent") return `${c.value}% OFF`;
    if (c.type === "fixed") return `${formatBdtPaisa(c.value)} OFF`;
    return "FREE DELIVERY";
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Promotions
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Coupons
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {coupons.length} promo codes · Validated server-side at checkout
          </p>
        </div>
        <Button type="button" onClick={openCreate}>
          <Plus className="size-4" strokeWidth={1.9} />
          <span>New Coupon</span>
        </Button>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12 text-xs text-muted-foreground gap-2">
            <Loader2 className="size-4 animate-spin" strokeWidth={2} />
            <span>Loading coupons...</span>
          </div>
        ) : coupons.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">
            No coupons created yet.
          </div>
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Discount</TableHead>
                    <TableHead>Min Subtotal</TableHead>
                    <TableHead className="text-right">Usage</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {coupons.map((c) => {
                    const isBusy = busyId === c.id;
                    return (
                      <TableRow key={c.id}>
                        <TableCell className="font-extrabold uppercase">
                          {c.code}
                        </TableCell>
                        <TableCell className="text-xs font-bold">
                          {formatCouponBenefit(c)}
                          {c.maxDiscount !== null && c.type === "percent" && (
                            <span className="text-muted-foreground font-normal ml-1">
                              (max {formatBdtPaisa(c.maxDiscount)})
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-xs tabular-nums">
                          {c.minSubtotal > 0
                            ? formatBdtPaisa(c.minSubtotal)
                            : "None"}
                        </TableCell>
                        <TableCell className="text-right text-xs tabular-nums">
                          {c.usedCount}
                          {c.usageLimit ? ` / ${c.usageLimit}` : ""}
                        </TableCell>
                        <TableCell>
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            disabled={isBusy}
                            onClick={() => void toggleActive(c)}
                          >
                            {c.isActive ? "ACTIVE" : "PAUSED"}
                          </Button>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex gap-1.5">
                            <Button
                              type="button"
                              size="icon-xs"
                              variant="outline"
                              disabled={isBusy}
                              onClick={() => openEdit(c)}
                            >
                              <Pencil className="size-3.5" strokeWidth={1.9} />
                            </Button>
                            <Button
                              type="button"
                              size="icon-xs"
                              variant="outline"
                              disabled={isBusy}
                              onClick={() => void deleteCoupon(c)}
                            >
                              <Trash2 className="size-3.5" strokeWidth={1.9} />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            <div className="divide-y divide-border md:hidden">
              {coupons.map((c) => {
                const isBusy = busyId === c.id;
                return (
                  <div key={c.id} className="p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <strong className="text-sm uppercase">{c.code}</strong>
                        <p className="text-muted-foreground">
                          {formatCouponBenefit(c)} · Used {c.usedCount}
                          {c.usageLimit ? `/${c.usageLimit}` : ""}
                        </p>
                      </div>
                      <Badge variant="outline">
                        {c.isActive ? "ACTIVE" : "PAUSED"}
                      </Badge>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => void toggleActive(c)}
                      >
                        {c.isActive ? "Pause" : "Activate"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => openEdit(c)}
                      >
                        Edit
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => void deleteCoupon(c)}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      <Pagination
        page={meta.page}
        limit={meta.limit}
        total={meta.total}
        totalPages={meta.totalPages}
        onPageChange={setPage}
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editing ? `Edit Coupon ${editing.code}` : "Create Coupon"}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="cp-code">Code *</Label>
                <Input
                  id="cp-code"
                  placeholder="EID20"
                  className="mt-1.5 uppercase"
                  {...form.register("code")}
                />
              </div>
              <div>
                <Label>Type</Label>
                <Select
                  value={watchedType}
                  onValueChange={(v) =>
                    form.setValue("type", (v as CouponType) || "percent")
                  }
                >
                  <SelectTrigger className="mt-1.5 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percent">Percent (%)</SelectItem>
                    <SelectItem value="fixed">Fixed Amount (৳)</SelectItem>
                    <SelectItem value="free_delivery">Free Delivery</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {watchedType !== "free_delivery" && (
                <div>
                  <Label htmlFor="cp-val">
                    {watchedType === "percent"
                      ? "Percentage (1-100) *"
                      : "Discount Amount (৳ BDT) *"}
                  </Label>
                  <Input
                    id="cp-val"
                    type="number"
                    className="mt-1.5"
                    {...form.register("valueInput")}
                  />
                </div>
              )}

              <div>
                <Label htmlFor="cp-min">Minimum Subtotal (৳ BDT)</Label>
                <Input
                  id="cp-min"
                  type="number"
                  className="mt-1.5"
                  {...form.register("minSubtotalTaka")}
                />
              </div>

              {watchedType === "percent" && (
                <div>
                  <Label htmlFor="cp-max">Max Discount Cap (৳ BDT)</Label>
                  <Input
                    id="cp-max"
                    type="number"
                    placeholder="Optional"
                    className="mt-1.5"
                    {...form.register("maxDiscountTaka")}
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="cp-ulim">Total Usage Limit</Label>
                <Input
                  id="cp-ulim"
                  type="number"
                  placeholder="Unlimited"
                  className="mt-1.5"
                  {...form.register("usageLimit")}
                />
              </div>
              <div>
                <Label htmlFor="cp-plim">Per Phone/Customer Limit</Label>
                <Input
                  id="cp-plim"
                  type="number"
                  placeholder="Unlimited"
                  className="mt-1.5"
                  {...form.register("perCustomerLimit")}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="cp-start">Starts At</Label>
                <Input
                  id="cp-start"
                  type="datetime-local"
                  className="mt-1.5"
                  {...form.register("startsAt")}
                />
              </div>
              <div>
                <Label htmlFor="cp-end">Ends At</Label>
                <Input
                  id="cp-end"
                  type="datetime-local"
                  className="mt-1.5"
                  {...form.register("endsAt")}
                />
              </div>
            </div>

            <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-bold uppercase">
              <Checkbox
                checked={form.watch("isActive")}
                onCheckedChange={(c) => form.setValue("isActive", Boolean(c))}
              />
              <span>Active immediately</span>
            </label>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && (
                  <Loader2 className="size-4 animate-spin" strokeWidth={2} />
                )}
                <span>{editing ? "Save Changes" : "Create Coupon"}</span>
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function CouponsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-muted-foreground">
          Loading coupons...
        </div>
      }
    >
      <CouponsContent />
    </Suspense>
  );
}
