"use client";

import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowDown,
  ArrowUp,
  Loader2,
  Pencil,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { AdminApiError, adminApiFetch } from "@/lib/api";
import {
  formatBdtPaisa,
  type AdminBannerDto,
  type AdminHomepageSectionDto,
} from "@/lib/contracts";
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

const SECTION_LABELS: Record<string, string> = {
  new_arrivals: "New Arrivals",
  categories: "Shop by Category",
  best_sellers: "Best Sellers",
  hot_deals: "Hot Deals & Countdown",
  trust: "Trust Row",
  story: "Shop Story",
  voices: "Customer Voices",
  gallery: "#WearHefly Gallery",
};

const bannerFormSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(160),
  subtitle: z.string().trim().max(240).optional(),
  desktopImageUrl: z.string().trim().min(1, "Desktop image URL is required"),
  mobileImageUrl: z.string().trim().min(1, "Mobile image URL is required"),
  linkUrl: z.string().trim().min(1, "Link URL is required").max(500),
  ctaLabel: z.string().trim().max(60).optional(),
  priceTaka: z.string().optional(),
  compareAtPriceTaka: z.string().optional(),
  sortOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
  startsAt: z.string().optional(),
  endsAt: z.string().optional(),
});

type BannerFormValues = z.infer<typeof bannerFormSchema>;

function toDatetimeLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const offsetMs = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offsetMs).toISOString().slice(0, 16);
}

export default function ContentPage() {
  const [tab, setTab] = useState<"banners" | "sections">("banners");
  const [banners, setBanners] = useState<AdminBannerDto[]>([]);
  const [sections, setSections] = useState<AdminHomepageSectionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdminBannerDto | null>(null);
  const [savingBanner, setSavingBanner] = useState(false);
  const [savingSections, setSavingSections] = useState(false);
  const [busyBannerId, setBusyBannerId] = useState<string | null>(null);

  const form = useForm<BannerFormValues>({
    resolver: zodResolver(bannerFormSchema) as never,
    defaultValues: {
      title: "",
      subtitle: "",
      desktopImageUrl: "",
      mobileImageUrl: "",
      linkUrl: "/shop",
      ctaLabel: "Shop Now",
      priceTaka: "",
      compareAtPriceTaka: "",
      sortOrder: 0,
      isActive: true,
      startsAt: "",
      endsAt: "",
    },
  });

  const loadContent = useCallback(async () => {
    setLoading(true);
    try {
      const [bannerRes, sectionRes] = await Promise.all([
        adminApiFetch<AdminBannerDto[]>("/banners"),
        adminApiFetch<AdminHomepageSectionDto[]>("/homepage-sections"),
      ]);
      setBanners(bannerRes);
      setSections(
        [...sectionRes].sort((a, b) => a.sortOrder - b.sortOrder),
      );
    } catch (err) {
      toast.error(
        err instanceof AdminApiError ? err.message : "Failed to load content.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadContent();
  }, [loadContent]);

  function openCreateBanner() {
    setEditing(null);
    form.reset({
      title: "",
      subtitle: "",
      desktopImageUrl: "",
      mobileImageUrl: "",
      linkUrl: "/shop",
      ctaLabel: "Shop Now",
      priceTaka: "",
      compareAtPriceTaka: "",
      sortOrder: banners.length,
      isActive: true,
      startsAt: "",
      endsAt: "",
    });
    setDialogOpen(true);
  }

  function openEditBanner(b: AdminBannerDto) {
    setEditing(b);
    form.reset({
      title: b.title,
      subtitle: b.subtitle || "",
      desktopImageUrl: b.desktopImageUrl,
      mobileImageUrl: b.mobileImageUrl,
      linkUrl: b.linkUrl,
      ctaLabel: b.ctaLabel || "",
      priceTaka:
        b.pricePaisa !== null ? String(Math.round(b.pricePaisa / 100)) : "",
      compareAtPriceTaka:
        b.compareAtPricePaisa !== null
          ? String(Math.round(b.compareAtPricePaisa / 100))
          : "",
      sortOrder: b.sortOrder,
      isActive: b.isActive,
      startsAt: toDatetimeLocal(b.startsAt),
      endsAt: toDatetimeLocal(b.endsAt),
    });
    setDialogOpen(true);
  }

  async function onSubmitBanner(values: BannerFormValues) {
    const pricePaisa =
      values.priceTaka && Number(values.priceTaka) > 0
        ? Math.round(Number(values.priceTaka) * 100)
        : null;
    const compareAtPricePaisa =
      values.compareAtPriceTaka && Number(values.compareAtPriceTaka) > 0
        ? Math.round(Number(values.compareAtPriceTaka) * 100)
        : null;

    const payload = {
      title: values.title,
      subtitle: values.subtitle?.trim() || null,
      desktopImageUrl: values.desktopImageUrl,
      mobileImageUrl: values.mobileImageUrl,
      linkUrl: values.linkUrl,
      ctaLabel: values.ctaLabel?.trim() || null,
      pricePaisa,
      compareAtPricePaisa,
      sortOrder: values.sortOrder,
      isActive: values.isActive,
      startsAt: values.startsAt
        ? new Date(values.startsAt).toISOString()
        : null,
      endsAt: values.endsAt ? new Date(values.endsAt).toISOString() : null,
    };

    setSavingBanner(true);
    try {
      if (editing) {
        await adminApiFetch(`/banners/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        toast.success("Banner updated.");
      } else {
        await adminApiFetch("/banners", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success("Banner created.");
      }
      setDialogOpen(false);
      await loadContent();
    } catch (err) {
      toast.error(
        err instanceof AdminApiError ? err.message : "Failed to save banner.",
      );
    } finally {
      setSavingBanner(false);
    }
  }

  async function toggleBannerActive(b: AdminBannerDto) {
    setBusyBannerId(b.id);
    try {
      await adminApiFetch(`/banners/${b.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !b.isActive }),
      });
      toast.success(b.isActive ? "Banner hidden." : "Banner activated.");
      await loadContent();
    } catch (err) {
      toast.error(
        err instanceof AdminApiError ? err.message : "Failed to update banner.",
      );
    } finally {
      setBusyBannerId(null);
    }
  }

  async function deleteBanner(b: AdminBannerDto) {
    if (!window.confirm(`Delete banner "${b.title}"?`)) return;
    setBusyBannerId(b.id);
    try {
      await adminApiFetch(`/banners/${b.id}`, { method: "DELETE" });
      toast.success("Banner deleted.");
      await loadContent();
    } catch (err) {
      toast.error(
        err instanceof AdminApiError ? err.message : "Failed to delete banner.",
      );
    } finally {
      setBusyBannerId(null);
    }
  }

  function moveSection(index: number, dir: -1 | 1) {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= sections.length) return;
    const copy = [...sections];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, moved);
    setSections(copy.map((s, i) => ({ ...s, sortOrder: i + 1 })));
  }

  async function saveSections() {
    setSavingSections(true);
    try {
      const updated = await adminApiFetch<AdminHomepageSectionDto[]>(
        "/homepage-sections",
        {
          method: "PATCH",
          body: JSON.stringify({
            sections: sections.map((s, i) => ({
              key: s.key,
              sortOrder: i + 1,
              isActive: s.isActive,
              config: s.config ?? {},
            })),
          }),
        },
      );
      setSections([...updated].sort((a, b) => a.sortOrder - b.sortOrder));
      toast.success("Homepage section order saved.");
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Failed to save homepage sections.",
      );
    } finally {
      setSavingSections(false);
    }
  }

  const desktopUrl = form.watch("desktopImageUrl");
  const mobileUrl = form.watch("mobileImageUrl");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold uppercase tracking-tight">
            Content &amp; Homepage
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Manage hero product banners and storefront section layout
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            type="button"
            variant={tab === "banners" ? "default" : "outline"}
            onClick={() => setTab("banners")}
          >
            Banners ({banners.length})
          </Button>
          <Button
            type="button"
            variant={tab === "sections" ? "default" : "outline"}
            onClick={() => setTab("sections")}
          >
            Homepage Sections
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="border border-border bg-white flex items-center justify-center py-12 text-xs text-muted-foreground gap-2">
          <Loader2 className="size-4 animate-spin" strokeWidth={2} />
          <span>Loading content...</span>
        </div>
      ) : tab === "banners" ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button type="button" onClick={openCreateBanner}>
              <Plus className="size-4" strokeWidth={1.9} />
              <span>New Banner</span>
            </Button>
          </div>

          <div className="border border-border bg-white divide-y divide-border">
            {banners.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                No banners configured yet.
              </div>
            ) : (
              banners.map((b) => {
                const isBusy = busyBannerId === b.id;
                return (
                  <div
                    key={b.id}
                    className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={b.desktopImageUrl}
                        alt={b.title}
                        className="h-16 w-28 shrink-0 border border-border object-cover bg-background"
                      />
                      <div className="space-y-1 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="text-sm">{b.title}</strong>
                          <Badge variant="outline">
                            {b.isActive ? "ACTIVE" : "HIDDEN"}
                          </Badge>
                          <Badge variant="outline">Order #{b.sortOrder}</Badge>
                        </div>
                        {b.subtitle && (
                          <p className="text-muted-foreground">{b.subtitle}</p>
                        )}
                        <p className="text-[11px] text-muted-foreground">
                          Link: {b.linkUrl}
                          {b.ctaLabel ? ` · CTA: ${b.ctaLabel}` : ""}
                          {b.pricePaisa !== null
                            ? ` · ${formatBdtPaisa(b.pricePaisa)}`
                            : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => void toggleBannerActive(b)}
                      >
                        {b.isActive ? "Hide" : "Activate"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => openEditBanner(b)}
                      >
                        <Pencil className="size-3.5" strokeWidth={1.9} />
                        <span>Edit</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => void deleteBanner(b)}
                      >
                        <Trash2 className="size-3.5" strokeWidth={1.9} />
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <div className="border border-border bg-white p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <h2 className="text-sm font-extrabold uppercase tracking-wider">
                Homepage Section Order &amp; Visibility
              </h2>
              <p className="text-xs text-muted-foreground">
                Reordering takes effect on Shop homepage after cache refresh
              </p>
            </div>
            <Button
              type="button"
              disabled={savingSections}
              onClick={() => void saveSections()}
            >
              {savingSections ? (
                <Loader2 className="size-4 animate-spin" strokeWidth={2} />
              ) : (
                <Save className="size-4" strokeWidth={1.9} />
              )}
              <span>Save Layout</span>
            </Button>
          </div>

          <div className="divide-y divide-border border border-border">
            {sections.map((sec, idx) => (
              <div
                key={sec.key}
                className="flex flex-wrap items-center justify-between gap-3 p-3 text-xs"
              >
                <div className="flex items-center gap-3">
                  <span className="w-6 text-center font-extrabold tabular-nums">
                    {idx + 1}
                  </span>
                  <Checkbox
                    checked={sec.isActive}
                    onCheckedChange={(checked) =>
                      setSections((prev) =>
                        prev.map((s) =>
                          s.key === sec.key
                            ? { ...s, isActive: Boolean(checked) }
                            : s,
                        ),
                      )
                    }
                  />
                  <div>
                    <p className="font-bold uppercase">
                      {SECTION_LABELS[sec.key] ?? sec.key}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      key: {sec.key}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="outline"
                    disabled={idx === 0}
                    onClick={() => moveSection(idx, -1)}
                    aria-label="Move up"
                  >
                    <ArrowUp className="size-3.5" strokeWidth={1.9} />
                  </Button>
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="outline"
                    disabled={idx === sections.length - 1}
                    onClick={() => moveSection(idx, 1)}
                    aria-label="Move down"
                  >
                    <ArrowDown className="size-3.5" strokeWidth={1.9} />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editing ? `Edit Banner: ${editing.title}` : "Create Banner"}
            </DialogTitle>
          </DialogHeader>

          <form
            onSubmit={form.handleSubmit(onSubmitBanner)}
            className="space-y-4"
          >
            <div>
              <Label htmlFor="bn-title">Headline *</Label>
              <Input
                id="bn-title"
                className="mt-1.5"
                placeholder="Midnight Rider Jacket"
                {...form.register("title")}
              />
              {form.formState.errors.title && (
                <p className="text-xs text-destructive mt-1">
                  {form.formState.errors.title.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="bn-sub">Subtitle</Label>
              <Input
                id="bn-sub"
                className="mt-1.5"
                placeholder="Optional short note"
                {...form.register("subtitle")}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Desktop Image * (product shot, no people)</Label>
                <ImageUploader
                  folder="banners"
                  value={desktopUrl}
                  onChange={(url) =>
                    form.setValue("desktopImageUrl", url, {
                      shouldValidate: true,
                    })
                  }
                />
                {form.formState.errors.desktopImageUrl && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.desktopImageUrl.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label>Mobile Image *</Label>
                <ImageUploader
                  folder="banners"
                  value={mobileUrl}
                  onChange={(url) =>
                    form.setValue("mobileImageUrl", url, {
                      shouldValidate: true,
                    })
                  }
                />
                {form.formState.errors.mobileImageUrl && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.mobileImageUrl.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="bn-link">Destination Link *</Label>
                <Input
                  id="bn-link"
                  className="mt-1.5"
                  placeholder="/shop"
                  {...form.register("linkUrl")}
                />
              </div>
              <div>
                <Label htmlFor="bn-cta">CTA Label</Label>
                <Input
                  id="bn-cta"
                  className="mt-1.5"
                  placeholder="Shop Now"
                  {...form.register("ctaLabel")}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <Label htmlFor="bn-price">Price (৳ BDT)</Label>
                <Input
                  id="bn-price"
                  type="number"
                  className="mt-1.5"
                  placeholder="Optional"
                  {...form.register("priceTaka")}
                />
              </div>
              <div>
                <Label htmlFor="bn-compare">Compare-At (৳ BDT)</Label>
                <Input
                  id="bn-compare"
                  type="number"
                  className="mt-1.5"
                  placeholder="Optional"
                  {...form.register("compareAtPriceTaka")}
                />
              </div>
              <div>
                <Label htmlFor="bn-order">Sort Order</Label>
                <Input
                  id="bn-order"
                  type="number"
                  className="mt-1.5"
                  {...form.register("sortOrder")}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="bn-start">Starts At</Label>
                <Input
                  id="bn-start"
                  type="datetime-local"
                  className="mt-1.5"
                  {...form.register("startsAt")}
                />
              </div>
              <div>
                <Label htmlFor="bn-end">Ends At</Label>
                <Input
                  id="bn-end"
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
              <span>Active on storefront</span>
            </label>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingBanner}>
                {savingBanner && (
                  <Loader2 className="size-4 animate-spin" strokeWidth={2} />
                )}
                <span>{editing ? "Save Changes" : "Create Banner"}</span>
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
