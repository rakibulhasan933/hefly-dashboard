"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Check, Copy, Loader2, Pencil, Plus, Sparkles, Star, Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { ImageUploader } from "@/components/admin/image-uploader";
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
import { Textarea } from "@/components/ui/textarea";
import { AdminApiError, adminApiFetch } from "@/lib/api";
import {
  PRODUCT_STATUSES,
  type AdminAiProductCopyDto,
  type AdminCategoryDto,
  type AdminProductDto,
  type AdminProductImageDto,
  type AdminProductVariantDto,
  type ProductStatus,
  type SizeChartRowDto,
} from "@/lib/contracts";

const productFormSchema = z.object({
  name: z.string().trim().min(2, "Product name is required").max(160),
  slug: z.string().trim().max(180).optional(),
  categoryId: z.string().uuid("Select a category"),
  description: z.string().trim().max(4000),
  fabricGsm: z.string().trim().max(120).optional(),
  basePriceTaka: z.coerce.number().positive("Price must be > 0"),
  compareAtPriceTaka: z.string().optional(),
  status: z.enum(PRODUCT_STATUSES),
  isNewArrival: z.boolean(),
  isBestSeller: z.boolean(),
  isHotDeal: z.boolean(),
  hotDealEndsAt: z.string().optional(),
  seoTitle: z.string().trim().max(160).optional(),
  seoDescription: z.string().trim().max(320).optional(),
});
type ProductFormValues = z.infer<typeof productFormSchema>;

interface DraftVariant {
  id?: string;
  size: string;
  colour: string;
  colourHex: string;
  sku: string;
  priceOverrideTaka: string;
  stockQty: string;
  lowStockThreshold: string;
}

function toLocalDatetimeValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ProductEditor({
  initialProduct,
}: {
  initialProduct?: AdminProductDto;
}) {
  const router = useRouter();
  const isEdit = Boolean(initialProduct);

  const [categories, setCategories] = React.useState<AdminCategoryDto[]>([]);
  const [images, setImages] = React.useState<AdminProductImageDto[]>(
    initialProduct?.images ?? [],
  );
  const [newImgUrl, setNewImgUrl] = React.useState("");
  const [newImgAlt, setNewImgAlt] = React.useState("");
  const [savingImages, setSavingImages] = React.useState(false);

  const [sizeChart, setSizeChart] = React.useState<SizeChartRowDto[]>(
    initialProduct?.sizeChart ?? [],
  );

  // AI Product Copy state
  const [aiNotes, setAiNotes] = React.useState("");
  const [aiIncludeBangla, setAiIncludeBangla] = React.useState(true);
  const [aiCopyBusy, setAiCopyBusy] = React.useState(false);
  const [aiCopyResult, setAiCopyResult] =
    React.useState<AdminAiProductCopyDto | null>(null);
  const [aiCopyOpen, setAiCopyOpen] = React.useState(false);
  const [copiedField, setCopiedField] = React.useState<string | null>(null);

  // Variants state (on create, sent inline; on edit, persisted individually via API)
  const [variants, setVariants] = React.useState<AdminProductVariantDto[]>(
    initialProduct?.variants ?? [],
  );
  const [draftVariant, setDraftVariant] = React.useState<DraftVariant>({
    size: "M",
    colour: "Black",
    colourHex: "#111111",
    sku: "",
    priceOverrideTaka: "",
    stockQty: "10",
    lowStockThreshold: "5",
  });
  const [variantBusy, setVariantBusy] = React.useState(false);
  const [editingVariant, setEditingVariant] =
    React.useState<AdminProductVariantDto | null>(null);
  const [editVarForm, setEditVarForm] = React.useState({
    size: "",
    colour: "",
    colourHex: "",
    sku: "",
    priceOverrideTaka: "",
    lowStockThreshold: "5",
  });
  const [savingEditVar, setSavingEditVar] = React.useState(false);

  const openEditVariant = (v: AdminProductVariantDto) => {
    setEditingVariant(v);
    setEditVarForm({
      size: v.size,
      colour: v.colour,
      colourHex: v.colourHex ?? "",
      sku: v.sku,
      priceOverrideTaka:
        v.priceOverride !== null ? String(Math.round(v.priceOverride / 100)) : "",
      lowStockThreshold: String(v.lowStockThreshold),
    });
  };

  const handleSaveVariantEdit = async () => {
    if (!editingVariant) return;
    if (!editVarForm.size.trim() || !editVarForm.colour.trim() || !editVarForm.sku.trim()) {
      toast.error("Size, colour, and SKU are required.");
      return;
    }
    const priceOverride =
      editVarForm.priceOverrideTaka.trim() !== ""
        ? Math.round(Number(editVarForm.priceOverrideTaka) * 100)
        : null;
    setSavingEditVar(true);
    try {
      const updated = await adminApiFetch<AdminProductVariantDto>(
        `/variants/${editingVariant.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            size: editVarForm.size.trim(),
            colour: editVarForm.colour.trim(),
            colourHex: editVarForm.colourHex.trim() || null,
            sku: editVarForm.sku.trim().toUpperCase(),
            priceOverride: priceOverride && priceOverride > 0 ? priceOverride : null,
            lowStockThreshold: Math.max(
              0,
              Number.parseInt(editVarForm.lowStockThreshold || "5", 10) || 5,
            ),
          }),
        },
      );
      setVariants((prev) =>
        prev.map((x) => (x.id === editingVariant.id ? updated : x)),
      );
      setEditingVariant(null);
      toast.success("Variant updated.");
    } catch (err) {
      toast.error(
        err instanceof AdminApiError ? err.message : "Failed to update variant.",
      );
    } finally {
      setSavingEditVar(false);
    }
  };

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema) as never,
    defaultValues: {
      name: initialProduct?.name ?? "",
      slug: initialProduct?.slug ?? "",
      categoryId: initialProduct?.categoryId ?? "",
      description: initialProduct?.description ?? "",
      fabricGsm: initialProduct?.fabricGsm ?? "",
      basePriceTaka: initialProduct
        ? Math.round(initialProduct.basePrice / 100)
        : 1290,
      compareAtPriceTaka: initialProduct?.compareAtPrice
        ? String(Math.round(initialProduct.compareAtPrice / 100))
        : "",
      status: initialProduct?.status ?? "draft",
      isNewArrival: initialProduct?.isNewArrival ?? false,
      isBestSeller: initialProduct?.isBestSeller ?? false,
      isHotDeal: initialProduct?.isHotDeal ?? false,
      hotDealEndsAt: toLocalDatetimeValue(initialProduct?.hotDealEndsAt ?? null),
      seoTitle: initialProduct?.seoTitle ?? "",
      seoDescription: initialProduct?.seoDescription ?? "",
    },
  });

  React.useEffect(() => {
    let active = true;
    adminApiFetch<AdminCategoryDto[]>("/categories")
      .then((list) => {
        if (!active) return;
        const cats = Array.isArray(list) ? list : [];
        setCategories(cats);
        if (!initialProduct && cats.length > 0 && !form.getValues("categoryId")) {
          form.setValue("categoryId", cats[0].id);
        }
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, [initialProduct, form]);

  const addImageToList = () => {
    const url = newImgUrl.trim();
    if (!url) {
      toast.error("Upload or paste an image URL first.");
      return;
    }
    setImages((prev) => [
      ...prev,
      {
        url,
        alt: newImgAlt.trim() || form.getValues("name") || "Product image",
        sortOrder: prev.length,
        isPrimary: prev.length === 0,
      },
    ]);
    setNewImgUrl("");
    setNewImgAlt("");
  };

  const setPrimaryImage = (idx: number) => {
    setImages((prev) =>
      prev.map((img, i) => ({ ...img, isPrimary: i === idx })),
    );
  };

  const removeImage = (idx: number) => {
    setImages((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      if (next.length > 0 && !next.some((x) => x.isPrimary)) {
        next[0] = { ...next[0], isPrimary: true };
      }
      return next.map((x, i) => ({ ...x, sortOrder: i }));
    });
  };

  const handleSaveImagesOnEdit = async () => {
    if (!initialProduct) return;
    setSavingImages(true);
    try {
      const saved = await adminApiFetch<AdminProductImageDto[]>(
        `/products/${initialProduct.id}/images`,
        {
          method: "PUT",
          body: JSON.stringify({
            images: images.map((img, idx) => ({
              url: img.url,
              alt: img.alt || "",
              sortOrder: idx,
              isPrimary: img.isPrimary,
            })),
          }),
        },
      );
      setImages(Array.isArray(saved) ? saved : images);
      toast.success("Product images updated.");
    } catch (err) {
      const msg =
        err instanceof AdminApiError ? err.message : "Could not save images.";
      toast.error(msg);
    } finally {
      setSavingImages(false);
    }
  };

  const handleAddVariant = async () => {
    if (!draftVariant.size.trim() || !draftVariant.colour.trim() || !draftVariant.sku.trim()) {
      toast.error("Size, colour, and SKU are required for a variant.");
      return;
    }

    const priceOverride =
      draftVariant.priceOverrideTaka.trim() !== ""
        ? Math.round(Number(draftVariant.priceOverrideTaka) * 100)
        : null;

    const payload = {
      size: draftVariant.size.trim(),
      colour: draftVariant.colour.trim(),
      colourHex: draftVariant.colourHex.trim() || null,
      sku: draftVariant.sku.trim().toUpperCase(),
      priceOverride: priceOverride && priceOverride > 0 ? priceOverride : null,
      stockQty: Math.max(0, Number.parseInt(draftVariant.stockQty || "0", 10) || 0),
      lowStockThreshold: Math.max(
        0,
        Number.parseInt(draftVariant.lowStockThreshold || "5", 10) || 5,
      ),
    };

    if (!initialProduct) {
      setVariants((prev) => [
        ...prev,
        { id: `draft-${Date.now()}`, ...payload },
      ]);
      setDraftVariant((v) => ({ ...v, sku: "" }));
      return;
    }

    setVariantBusy(true);
    try {
      const created = await adminApiFetch<AdminProductVariantDto>(
        `/products/${initialProduct.id}/variants`,
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
      );
      setVariants((prev) => [...prev, created]);
      setDraftVariant((v) => ({ ...v, sku: "" }));
      toast.success(`Variant ${created.sku} added.`);
    } catch (err) {
      const msg =
        err instanceof AdminApiError ? err.message : "Could not add variant.";
      toast.error(msg);
    } finally {
      setVariantBusy(false);
    }
  };

  const onSubmit = async (values: ProductFormValues) => {
    const basePrice = Math.round(values.basePriceTaka * 100);
    const compareAtRaw = values.compareAtPriceTaka?.trim()
      ? Math.round(Number(values.compareAtPriceTaka) * 100)
      : null;

    const body = {
      name: values.name,
      slug: values.slug?.trim() ? values.slug.trim() : undefined,
      categoryId: values.categoryId,
      description: values.description,
      fabricGsm: values.fabricGsm?.trim() || null,
      basePrice,
      compareAtPrice:
        compareAtRaw && compareAtRaw > 0 ? compareAtRaw : null,
      status: values.status,
      isNewArrival: values.isNewArrival,
      isBestSeller: values.isBestSeller,
      isHotDeal: values.isHotDeal,
      hotDealEndsAt: values.hotDealEndsAt?.trim()
        ? new Date(values.hotDealEndsAt).toISOString()
        : null,
      sizeChart: sizeChart.length > 0 ? sizeChart : null,
      seoTitle: values.seoTitle?.trim() || null,
      seoDescription: values.seoDescription?.trim() || null,
    };

    try {
      if (initialProduct) {
        await adminApiFetch(`/products/${initialProduct.id}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        });
        toast.success("Product details saved.");
      } else {
        const created = await adminApiFetch<AdminProductDto>("/products", {
          method: "POST",
          body: JSON.stringify({
            ...body,
            images: images.map((img, idx) => ({
              url: img.url,
              alt: img.alt || values.name,
              sortOrder: idx,
              isPrimary: img.isPrimary,
            })),
            variants: variants.map((v) => ({
              size: v.size,
              colour: v.colour,
              colourHex: v.colourHex,
              sku: v.sku,
              priceOverride: v.priceOverride,
              stockQty: v.stockQty,
              lowStockThreshold: v.lowStockThreshold,
            })),
          }),
        });
        toast.success("Product created.");
        router.replace(`/products/${created.id}`);
      }
    } catch (err) {
      const msg =
        err instanceof AdminApiError ? err.message : "Could not save product.";
      toast.error(msg);
    }
  };

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(key);
      toast.success("Copied to clipboard");
      window.setTimeout(() => setCopiedField(null), 1600);
    } catch {
      toast.error("Could not copy text.");
    }
  };

  const handleGenerateAiCopy = async () => {
    const name = form.getValues("name").trim();
    const basePriceTaka = Number(form.getValues("basePriceTaka") || 0);
    if (name.length < 2) {
      toast.error("Enter a product name first so AI knows what to write about.");
      return;
    }
    if (!basePriceTaka || basePriceTaka <= 0) {
      toast.error("Enter a valid selling price (৳ BDT) first.");
      return;
    }
    const categoryName =
      categories.find((c) => c.id === form.getValues("categoryId"))?.name ||
      undefined;

    setAiCopyBusy(true);
    try {
      const res = await adminApiFetch<AdminAiProductCopyDto>("/ai/product-copy", {
        method: "POST",
        body: JSON.stringify({
          name,
          category: categoryName,
          fabricGsm: form.getValues("fabricGsm")?.trim() || undefined,
          notes: aiNotes.trim() || undefined,
          basePriceTaka,
          includeBangla: aiIncludeBangla,
        }),
      });
      form.setValue("description", res.description, { shouldDirty: true });
      form.setValue("seoTitle", res.seoTitle, { shouldDirty: true });
      form.setValue("seoDescription", res.seoDescription, { shouldDirty: true });
      setAiCopyResult(res);
      setAiCopyOpen(true);
      toast.success(
        res.aiPowered
          ? "AI product copy & ad captions generated!"
          : "Smart product copy & ad captions populated!",
      );
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Could not generate AI copy.",
      );
    } finally {
      setAiCopyBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/products"
            className="inline-flex size-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-2xs hover:bg-slate-50"
            aria-label="Back to products"
          >
            <ArrowLeft className="size-4" strokeWidth={1.9} />
          </Link>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              Catalog
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              {isEdit ? initialProduct?.name : "New Product"}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {aiCopyResult && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAiCopyOpen(true)}
            >
              View Ad Captions
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            disabled={aiCopyBusy}
            onClick={() => void handleGenerateAiCopy()}
            className="bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm hover:from-indigo-700 hover:to-violet-700"
          >
            {aiCopyBusy ? (
              <Loader2 className="size-3.5 animate-spin" strokeWidth={2} />
            ) : (
              <Sparkles className="size-3.5" strokeWidth={2} />
            )}
            <span>{aiCopyBusy ? "Generating..." : "Generate with AI"}</span>
          </Button>
        </div>
      </div>

      {/* AI Copy Assistant Strip */}
      <div className="rounded-2xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50/80 via-white to-violet-50/70 p-4 shadow-2xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1 space-y-1">
            <p className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
              <Sparkles className="size-3.5 text-indigo-600" strokeWidth={2} />
              <span>AI Product Copy, SEO &amp; FB/IG Ad Generator</span>
            </p>
            <Input
              value={aiNotes}
              onChange={(e) => setAiNotes(e.target.value)}
              placeholder="Optional AI notes (e.g. drop-shoulder fit, matte metal zipper, summer-friendly)"
              className="h-9 text-xs"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
              <Checkbox
                checked={aiIncludeBangla}
                onCheckedChange={(c) => setAiIncludeBangla(Boolean(c))}
              />
              <span>Include Bangla FB Ad</span>
            </label>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={aiCopyBusy}
              onClick={() => void handleGenerateAiCopy()}
            >
              {aiCopyBusy ? (
                <Loader2 className="size-3.5 animate-spin" strokeWidth={2} />
              ) : (
                <Sparkles className="size-3.5 text-indigo-600" strokeWidth={2} />
              )}
              <span>Generate Copy</span>
            </Button>
          </div>
        </div>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Core Details */}
          <section className="xl:col-span-7 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2.5">
              Basic Details
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="pd-name">Product Name *</Label>
                <Input
                  id="pd-name"
                  className="mt-1.5"
                  {...form.register("name")}
                />
                {form.formState.errors.name && (
                  <p className="mt-1 text-xs text-destructive">
                    {form.formState.errors.name.message}
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="pd-slug">Slug (optional)</Label>
                <Input
                  id="pd-slug"
                  placeholder="auto-generated"
                  className="mt-1.5"
                  {...form.register("slug")}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label>Category *</Label>
                <Select
                  value={form.watch("categoryId")}
                  onValueChange={(v) => form.setValue("categoryId", v || "")}
                >
                  <SelectTrigger className="mt-1.5 w-full">
                    <SelectValue placeholder="Select category">
                      {categories.find((c) => c.id === form.watch("categoryId"))
                        ?.name ?? "Select category"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {form.formState.errors.categoryId && (
                  <p className="mt-1 text-xs text-destructive">
                    {form.formState.errors.categoryId.message}
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="pd-fabric">Fabric / GSM</Label>
                <Input
                  id="pd-fabric"
                  placeholder="e.g. 220 GSM Combed Cotton"
                  className="mt-1.5"
                  {...form.register("fabricGsm")}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="pd-desc">Description</Label>
              <Textarea
                id="pd-desc"
                rows={4}
                className="mt-1.5"
                {...form.register("description")}
              />
            </div>

            {/* Size chart editor */}
            <div className="border-t border-border pt-4 space-y-2">
              <div className="flex items-center justify-between">
                <Label>Size Chart</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    setSizeChart((prev) => [
                      ...prev,
                      { size: "M", chest: '40"', length: '27"' },
                    ])
                  }
                >
                  <Plus className="size-3" strokeWidth={2} />
                  <span>Add Row</span>
                </Button>
              </div>
              {sizeChart.map((row, idx) => (
                <div key={idx} className="grid grid-cols-5 gap-2 items-center">
                  <Input
                    value={row.size}
                    onChange={(e) =>
                      setSizeChart((p) =>
                        p.map((r, i) =>
                          i === idx ? { ...r, size: e.target.value } : r,
                        ),
                      )
                    }
                    placeholder="Size"
                  />
                  <Input
                    value={row.chest || ""}
                    onChange={(e) =>
                      setSizeChart((p) =>
                        p.map((r, i) =>
                          i === idx ? { ...r, chest: e.target.value } : r,
                        ),
                      )
                    }
                    placeholder="Chest"
                  />
                  <Input
                    value={row.length || ""}
                    onChange={(e) =>
                      setSizeChart((p) =>
                        p.map((r, i) =>
                          i === idx ? { ...r, length: e.target.value } : r,
                        ),
                      )
                    }
                    placeholder="Length"
                  />
                  <Input
                    value={row.shoulder || ""}
                    onChange={(e) =>
                      setSizeChart((p) =>
                        p.map((r, i) =>
                          i === idx ? { ...r, shoulder: e.target.value } : r,
                        ),
                      )
                    }
                    placeholder="Shoulder"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Remove size chart row"
                    onClick={() =>
                      setSizeChart((p) => p.filter((_, i) => i !== idx))
                    }
                  >
                    <Trash2 className="size-3.5" strokeWidth={1.9} />
                  </Button>
                </div>
              ))}
            </div>
          </section>

          {/* Pricing, Flags, SEO */}
          <section className="xl:col-span-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4 self-start">
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2.5">
              Pricing, Visibility &amp; SEO
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="pd-price">Selling Price (৳ BDT) *</Label>
                <Input
                  id="pd-price"
                  type="number"
                  className="mt-1.5"
                  {...form.register("basePriceTaka")}
                />
              </div>
              <div>
                <Label htmlFor="pd-compare">Compare-At Price (৳ BDT)</Label>
                <Input
                  id="pd-compare"
                  type="number"
                  placeholder="Optional"
                  className="mt-1.5"
                  {...form.register("compareAtPriceTaka")}
                />
              </div>
            </div>

            <div>
              <Label>Publish Status</Label>
              <Select
                value={form.watch("status")}
                onValueChange={(v) =>
                  form.setValue("status", (v as ProductStatus) || "draft")
                }
              >
                <SelectTrigger className="mt-1.5 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRODUCT_STATUSES.map((st) => (
                    <SelectItem key={st} value={st}>
                      {st.toUpperCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2 border-t border-border pt-3">
              <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-bold uppercase">
                <Checkbox
                  checked={form.watch("isNewArrival")}
                  onCheckedChange={(c) =>
                    form.setValue("isNewArrival", Boolean(c))
                  }
                />
                <span>New Arrival</span>
              </label>
              <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-bold uppercase">
                <Checkbox
                  checked={form.watch("isBestSeller")}
                  onCheckedChange={(c) =>
                    form.setValue("isBestSeller", Boolean(c))
                  }
                />
                <span>Best Seller</span>
              </label>
              <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-bold uppercase">
                <Checkbox
                  checked={form.watch("isHotDeal")}
                  onCheckedChange={(c) => form.setValue("isHotDeal", Boolean(c))}
                />
                <span>Hot Deal</span>
              </label>
            </div>

            {form.watch("isHotDeal") && (
              <div>
                <Label htmlFor="pd-deal-end">Hot Deal Ends At</Label>
                <Input
                  id="pd-deal-end"
                  type="datetime-local"
                  className="mt-1.5"
                  {...form.register("hotDealEndsAt")}
                />
              </div>
            )}

            <div className="border-t border-border pt-3 space-y-3">
              <div>
                <Label htmlFor="pd-seo-t">SEO Title</Label>
                <Input
                  id="pd-seo-t"
                  className="mt-1.5"
                  {...form.register("seoTitle")}
                />
              </div>
              <div>
                <Label htmlFor="pd-seo-d">SEO Description</Label>
                <Textarea
                  id="pd-seo-d"
                  rows={2}
                  className="mt-1.5"
                  {...form.register("seoDescription")}
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={form.formState.isSubmitting}
              size="lg"
              className="w-full"
            >
              {form.formState.isSubmitting && (
                <Loader2 className="size-4 animate-spin" strokeWidth={2} />
              )}
              <span>
                {isEdit ? "Save Product Details" : "Create Product"}
              </span>
            </Button>
          </section>
        </div>
      </form>

      {/* Images Section */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <h2 className="text-sm font-bold text-slate-900">
            Product Images ({images.length})
          </h2>
          {isEdit && (
            <Button
              type="button"
              size="sm"
              disabled={savingImages}
              onClick={handleSaveImagesOnEdit}
            >
              {savingImages && (
                <Loader2 className="size-3.5 animate-spin" strokeWidth={2} />
              )}
              <span>Save Image Order</span>
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-3">
            <ImageUploader
              folder="products"
              label="Add Product Image"
              value={newImgUrl}
              onChange={setNewImgUrl}
            />
            <Input
              value={newImgAlt}
              onChange={(e) => setNewImgAlt(e.target.value)}
              placeholder="Alt text (optional)"
            />
            <Button
              type="button"
              variant="outline"
              onClick={addImageToList}
              className="w-full"
            >
              <Plus className="size-4" strokeWidth={1.9} />
              <span>Add to Gallery</span>
            </Button>
          </div>

          <div className="lg:col-span-7">
            {images.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
                No images added yet.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {images.map((img, idx) => (
                  <div
                    key={`${img.url}-${idx}`}
                    className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-2 shadow-2xs"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.url}
                      alt={img.alt || "Product"}
                      className="aspect-square w-full rounded-lg border border-slate-100 object-cover"
                    />
                    <div className="flex items-center justify-between gap-1">
                      <Button
                        type="button"
                        variant={img.isPrimary ? "default" : "outline"}
                        size="xs"
                        onClick={() => setPrimaryImage(idx)}
                      >
                        <Star className="size-3" strokeWidth={2} />
                        <span>{img.isPrimary ? "Primary" : "Set Primary"}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-xs"
                        aria-label="Remove image"
                        onClick={() => removeImage(idx)}
                      >
                        <Trash2 className="size-3" strokeWidth={1.9} />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Variants Section */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
        <div className="border-b border-slate-100 pb-2.5">
          <h2 className="text-sm font-bold text-slate-900">
            Variants &amp; Opening Stock ({variants.length})
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-7 items-end rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <div>
            <Label>Size</Label>
            <Input
              value={draftVariant.size}
              onChange={(e) =>
                setDraftVariant((v) => ({ ...v, size: e.target.value }))
              }
              className="mt-1"
            />
          </div>
          <div>
            <Label>Colour</Label>
            <Input
              value={draftVariant.colour}
              onChange={(e) =>
                setDraftVariant((v) => ({ ...v, colour: e.target.value }))
              }
              className="mt-1"
            />
          </div>
          <div>
            <Label>Hex</Label>
            <Input
              value={draftVariant.colourHex}
              onChange={(e) =>
                setDraftVariant((v) => ({ ...v, colourHex: e.target.value }))
              }
              className="mt-1"
            />
          </div>
          <div className="col-span-2 sm:col-span-2">
            <Label>SKU *</Label>
            <Input
              value={draftVariant.sku}
              onChange={(e) =>
                setDraftVariant((v) => ({ ...v, sku: e.target.value }))
              }
              placeholder="HF-JKT-BLK-M"
              className="mt-1 uppercase"
            />
          </div>
          <div>
            <Label>Stock</Label>
            <Input
              type="number"
              value={draftVariant.stockQty}
              onChange={(e) =>
                setDraftVariant((v) => ({ ...v, stockQty: e.target.value }))
              }
              className="mt-1"
            />
          </div>
          <Button
            type="button"
            disabled={variantBusy}
            onClick={handleAddVariant}
          >
            {variantBusy ? (
              <Loader2 className="size-4 animate-spin" strokeWidth={2} />
            ) : (
              <Plus className="size-4" strokeWidth={1.9} />
            )}
            <span>Add</span>
          </Button>
        </div>

        {variants.length > 0 && (
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
            {variants.map((v) => (
              <div
                key={v.id}
                className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs bg-white"
              >
                <div className="flex items-center gap-2">
                  {v.colourHex && (
                    <span
                      className="size-3.5 rounded-full border border-slate-200"
                      style={{ backgroundColor: v.colourHex }}
                    />
                  )}
                  <strong className="uppercase">
                    {v.size} · {v.colour}
                  </strong>
                  <span className="text-muted-foreground">{v.sku}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="tabular-nums">
                    Stock {v.stockQty}
                  </Badge>
                  {initialProduct ? (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => openEditVariant(v)}
                      >
                        <Pencil className="size-3" strokeWidth={1.9} />
                        <span>Edit</span>
                      </Button>
                      <Link
                        href="/inventory"
                        className="inline-flex h-7 items-center border border-border px-2 text-[11px] font-bold uppercase hover:bg-muted"
                      >
                        Adjust Stock
                      </Link>
                    </>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-xs"
                      onClick={() =>
                        setVariants((prev) => prev.filter((x) => x.id !== v.id))
                      }
                    >
                      <Trash2 className="size-3" strokeWidth={1.9} />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <Dialog
        open={Boolean(editingVariant)}
        onOpenChange={(open) => !open && setEditingVariant(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Variant {editingVariant?.sku ?? ""}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Size *</Label>
                <Input
                  value={editVarForm.size}
                  onChange={(e) =>
                    setEditVarForm((p) => ({ ...p, size: e.target.value }))
                  }
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Colour *</Label>
                <Input
                  value={editVarForm.colour}
                  onChange={(e) =>
                    setEditVarForm((p) => ({ ...p, colour: e.target.value }))
                  }
                  className="mt-1"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Colour Hex</Label>
                <Input
                  value={editVarForm.colourHex}
                  onChange={(e) =>
                    setEditVarForm((p) => ({ ...p, colourHex: e.target.value }))
                  }
                  className="mt-1"
                />
              </div>
              <div>
                <Label>SKU *</Label>
                <Input
                  value={editVarForm.sku}
                  onChange={(e) =>
                    setEditVarForm((p) => ({ ...p, sku: e.target.value }))
                  }
                  className="mt-1 uppercase"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Price Override (৳ BDT)</Label>
                <Input
                  type="number"
                  placeholder="Optional"
                  value={editVarForm.priceOverrideTaka}
                  onChange={(e) =>
                    setEditVarForm((p) => ({
                      ...p,
                      priceOverrideTaka: e.target.value,
                    }))
                  }
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Low Stock Alert</Label>
                <Input
                  type="number"
                  value={editVarForm.lowStockThreshold}
                  onChange={(e) =>
                    setEditVarForm((p) => ({
                      ...p,
                      lowStockThreshold: e.target.value,
                    }))
                  }
                  className="mt-1"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingVariant(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={savingEditVar}
                onClick={() => void handleSaveVariantEdit()}
              >
                {savingEditVar && (
                  <Loader2 className="size-4 animate-spin" strokeWidth={2} />
                )}
                <span>Save Variant</span>
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* AI Generated Copy & Social Ad Captions Modal */}
      <Dialog open={aiCopyOpen} onOpenChange={setAiCopyOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="size-4 text-indigo-600" strokeWidth={2} />
              <span>AI Product Copy &amp; Ad Captions</span>
              {aiCopyResult && (
                <Badge variant={aiCopyResult.aiPowered ? "default" : "secondary"}>
                  {aiCopyResult.aiPowered ? "Vercel AI SDK" : "Smart Template"}
                </Badge>
              )}
            </DialogTitle>
          </DialogHeader>

          {aiCopyResult && (
            <div className="space-y-4 text-xs">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-emerald-800 font-medium">
                Description, SEO Title, and SEO Description have been applied to
                the product form. Copy the highlights and ad captions below:
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">Bullet Highlights</span>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyText(
                        "highlights",
                        aiCopyResult.highlights.map((h) => `• ${h}`).join("\n"),
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50 cursor-pointer"
                  >
                    {copiedField === "highlights" ? (
                      <Check className="size-3 text-emerald-600" />
                    ) : (
                      <Copy className="size-3" />
                    )}
                    <span>Copy</span>
                  </button>
                </div>
                <ul className="list-disc pl-4 space-y-1 text-slate-700">
                  {aiCopyResult.highlights.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">Facebook Ad (English)</span>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyText("fb-en", aiCopyResult.facebookAdEn)
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50 cursor-pointer"
                  >
                    {copiedField === "fb-en" ? (
                      <Check className="size-3 text-emerald-600" />
                    ) : (
                      <Copy className="size-3" />
                    )}
                    <span>Copy</span>
                  </button>
                </div>
                <p className="whitespace-pre-wrap text-slate-700 leading-relaxed">
                  {aiCopyResult.facebookAdEn}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">Instagram Caption (English)</span>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyText("ig-en", aiCopyResult.instagramAdEn)
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50 cursor-pointer"
                  >
                    {copiedField === "ig-en" ? (
                      <Check className="size-3 text-emerald-600" />
                    ) : (
                      <Copy className="size-3" />
                    )}
                    <span>Copy</span>
                  </button>
                </div>
                <p className="whitespace-pre-wrap text-slate-700 leading-relaxed">
                  {aiCopyResult.instagramAdEn}
                </p>
              </div>

              {aiCopyResult.facebookAdBn && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-indigo-900">
                      Facebook Ad (বাংলা)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyText("fb-bn", aiCopyResult.facebookAdBn!)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-[11px] font-semibold hover:bg-indigo-50 cursor-pointer"
                    >
                      {copiedField === "fb-bn" ? (
                        <Check className="size-3 text-emerald-600" />
                      ) : (
                        <Copy className="size-3" />
                      )}
                      <span>Copy</span>
                    </button>
                  </div>
                  <p className="whitespace-pre-wrap text-slate-800 leading-relaxed">
                    {aiCopyResult.facebookAdBn}
                  </p>
                </div>
              )}

              <div className="flex justify-end">
                <Button type="button" onClick={() => setAiCopyOpen(false)}>
                  Done
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
