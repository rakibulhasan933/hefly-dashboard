"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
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
import type { AdminInventoryItemDto, PaginationMeta } from "@/lib/contracts";

const adjustFormSchema = z.object({
  delta: z.coerce
    .number()
    .int()
    .refine((n) => n !== 0, "Delta cannot be 0"),
  reason: z.enum(["adjust", "import"]),
  note: z.string().trim().max(240).optional(),
});
type AdjustFormValues = z.infer<typeof adjustFormSchema>;

function InventoryContent() {
  const router = useRouter();
  const sp = useSearchParams();

  const qParam = sp.get("q") || "";
  const lowStockParam = sp.get("lowStock") === "true";
  const pageParam = Math.max(1, Number.parseInt(sp.get("page") || "1", 10) || 1);

  const [searchInput, setSearchInput] = React.useState(qParam);
  const [items, setItems] = React.useState<AdminInventoryItemDto[]>([]);
  const [meta, setMeta] = React.useState<PaginationMeta>({
    page: 1,
    limit: 30,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = React.useState(true);
  const [adjustingItem, setAdjustingItem] =
    React.useState<AdminInventoryItemDto | null>(null);

  const form = useForm<AdjustFormValues>({
    resolver: zodResolver(adjustFormSchema) as never,
    defaultValues: { delta: 5, reason: "import", note: "" },
  });

  const loadInventory = React.useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (qParam) qs.set("q", qParam);
      if (lowStockParam) qs.set("lowStock", "true");
      qs.set("page", String(pageParam));
      qs.set("limit", "30");

      const data = await adminApiFetch<{
        items: AdminInventoryItemDto[];
        meta: PaginationMeta;
      }>(`/inventory?${qs.toString()}`);
      setItems(data.items ?? []);
      setMeta(data.meta);
    } catch (err) {
      const msg =
        err instanceof AdminApiError
          ? err.message
          : "Could not load inventory.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [qParam, lowStockParam, pageParam]);

  React.useEffect(() => {
    void loadInventory();
  }, [loadInventory]);

  const pushFilter = (patch: {
    q?: string;
    lowStock?: boolean;
    page?: number;
  }) => {
    const qs = new URLSearchParams();
    const nextQ = patch.q ?? qParam;
    const nextLow = patch.lowStock ?? lowStockParam;
    const nextPage = patch.page ?? 1;
    if (nextQ.trim()) qs.set("q", nextQ.trim());
    if (nextLow) qs.set("lowStock", "true");
    if (nextPage > 1) qs.set("page", String(nextPage));
    const str = qs.toString();
    router.push(str ? `/inventory?${str}` : "/inventory");
  };

  const openAdjust = (item: AdminInventoryItemDto) => {
    setAdjustingItem(item);
    form.reset({ delta: 5, reason: "adjust", note: "" });
  };

  const onAdjustSubmit = async (values: AdjustFormValues) => {
    if (!adjustingItem) return;
    try {
      await adminApiFetch("/inventory/adjust", {
        method: "POST",
        body: JSON.stringify({
          variantId: adjustingItem.variantId,
          delta: values.delta,
          reason: values.reason,
          note: values.note?.trim() || undefined,
        }),
      });
      toast.success("Stock adjusted.");
      setAdjustingItem(null);
      void loadInventory();
    } catch (err) {
      const msg =
        err instanceof AdminApiError ? err.message : "Could not adjust stock.";
      toast.error(msg);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
          Stock Ledger
        </p>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
          Inventory ({meta.total} Variants)
        </h1>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            pushFilter({ q: searchInput, page: 1 });
          }}
          className="flex flex-1 min-w-60 gap-2 max-w-md"
        >
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-3 left-3 size-4 text-slate-400"
              strokeWidth={1.9}
            />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search product or SKU"
              className="pl-9"
            />
          </div>
          <Button type="submit">Search</Button>
        </form>

        <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700">
          <Checkbox
            checked={lowStockParam}
            onCheckedChange={(checked) =>
              pushFilter({ lowStock: Boolean(checked), page: 1 })
            }
          />
          <span>Low Stock Only</span>
        </label>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center gap-2 p-8 justify-center text-sm text-slate-500">
            <Loader2 className="size-4 animate-spin text-indigo-600" strokeWidth={2} />
            <span>Loading inventory...</span>
          </div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No variants match your filters.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Variant</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead>Threshold</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => {
                const isLow = item.stockQty <= item.lowStockThreshold;
                return (
                  <TableRow key={item.variantId}>
                    <TableCell className="font-bold text-slate-900">
                      <Link
                        href={`/products/${item.productId}`}
                        className="hover:text-indigo-600 hover:underline"
                      >
                        {item.productName}
                      </Link>
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      Size {item.size} · {item.colour}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {item.sku}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          item.stockQty === 0
                            ? "destructive"
                            : isLow
                              ? "warning"
                              : "success"
                        }
                        className="tabular-nums"
                      >
                        {item.stockQty}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums">
                      {item.lowStockThreshold}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => openAdjust(item)}
                      >
                        <SlidersHorizontal className="size-3" strokeWidth={1.9} />
                        <span>Adjust</span>
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>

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

      <Dialog
        open={Boolean(adjustingItem)}
        onOpenChange={(open) => {
          if (!open) setAdjustingItem(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Adjust Stock — {adjustingItem?.productName}
            </DialogTitle>
          </DialogHeader>
          {adjustingItem && (
            <form
              onSubmit={form.handleSubmit(onAdjustSubmit)}
              className="space-y-4"
            >
              <p className="text-xs text-muted-foreground">
                {adjustingItem.size} · {adjustingItem.colour} (SKU{" "}
                {adjustingItem.sku}) · Current stock:{" "}
                <strong className="text-foreground">
                  {adjustingItem.stockQty}
                </strong>
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="adj-delta">Delta (+/-)</Label>
                  <Input
                    id="adj-delta"
                    type="number"
                    className="mt-1.5"
                    {...form.register("delta")}
                  />
                  {form.formState.errors.delta && (
                    <p className="mt-1 text-xs text-destructive">
                      {form.formState.errors.delta.message}
                    </p>
                  )}
                </div>

                <div>
                  <Label>Reason</Label>
                  <Select
                    value={form.watch("reason")}
                    onValueChange={(v) =>
                      form.setValue(
                        "reason",
                        v === "import" ? "import" : "adjust",
                      )
                    }
                  >
                    <SelectTrigger className="mt-1.5 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="adjust">Manual Adjust</SelectItem>
                      <SelectItem value="import">Restock / Import</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="adj-note">Note (optional)</Label>
                <Input
                  id="adj-note"
                  placeholder="Received batch from factory..."
                  className="mt-1.5"
                  {...form.register("note")}
                />
              </div>

              <div className="flex gap-2">
                <Button
                  type="submit"
                  disabled={form.formState.isSubmitting}
                  className="flex-1"
                >
                  {form.formState.isSubmitting && (
                    <Loader2 className="size-4 animate-spin" strokeWidth={2} />
                  )}
                  <span>Apply Adjustment</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAdjustingItem(null)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function AdminInventoryPage() {
  return (
    <React.Suspense
      fallback={
        <div className="p-6 text-sm text-muted-foreground">
          Loading inventory...
        </div>
      }
    >
      <InventoryContent />
    </React.Suspense>
  );
}
