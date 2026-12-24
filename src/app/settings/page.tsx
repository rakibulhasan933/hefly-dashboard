"use client";

import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowUpRight, KeyRound, Loader2, MapPin, Palette, Plus, RotateCcw, Save, ShieldAlert, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { ImageUploader } from "@/components/admin/image-uploader";
import { SecurityPasswordCard } from "@/components/admin/security-password-card";
import { AdminApiError, adminApiFetch } from "@/lib/api";
import {
  BD_PHONE_REGEX,
  BLOCKLIST_TYPES,
  COURIER_PROVIDERS,
  type AdminBlocklistItemDto,
  type AdminSettingsPayload,
  type BlocklistType,
  type CourierProviderName,
  type PaginationMeta,
} from "@/lib/contracts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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

const optionalSocialUrl = z
  .string()
  .trim()
  .max(300)
  .refine(
    (v) => v === "" || /^https?:\/\/.+/i.test(v),
    "Enter a valid http(s) URL or leave blank",
  );

function parseGoogleMapsEmbedClient(raw: string): string | null {
  let candidate = raw.trim();
  if (!candidate) return null;
  if (/<iframe/i.test(candidate)) {
    const match = candidate.match(/\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)')/i);
    if (!match) return null;
    candidate = (match[1] || match[2] || "").trim();
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();
    if (
      host !== "www.google.com" &&
      host !== "google.com" &&
      host !== "maps.google.com"
    ) {
      return null;
    }
    if (path.startsWith("/maps/embed")) return parsed.toString();
    if (parsed.searchParams.get("output") === "embed") return parsed.toString();
    const qParam =
      parsed.searchParams.get("q") || parsed.searchParams.get("query");
    if (qParam) {
      return `https://www.google.com/maps?q=${encodeURIComponent(qParam)}&output=embed`;
    }
    const placeMatch = parsed.pathname.match(/\/maps\/place\/([^/]+)/i);
    if (placeMatch?.[1]) {
      const placeName = decodeURIComponent(placeMatch[1]).replace(/\+/g, " ");
      return `https://www.google.com/maps?q=${encodeURIComponent(placeName)}&output=embed`;
    }
    if (path.startsWith("/maps")) {
      parsed.searchParams.set("output", "embed");
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function isValidGoogleMapsDirectionsClient(raw: string): boolean {
  const candidate = raw.trim();
  if (!candidate) return true;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === "www.google.com" ||
      host === "maps.google.com" ||
      host === "google.com" ||
      host === "maps.app.goo.gl"
    );
  } catch {
    return false;
  }
}

const storeSettingsSchema = z
  .object({
    insideDhakaTaka: z.coerce.number().int().min(0),
    outsideDhakaTaka: z.coerce.number().int().min(0),
    freeDeliveryThresholdTaka: z.string().optional(),
    codEnabled: z.boolean(),
    bkashManualEnabled: z.boolean(),
    bkashNumber: z.string().trim().min(1, "bKash number is required").max(60),
    bkashInstructions: z
      .string()
      .trim()
      .min(1, "bKash instructions required")
      .max(500),
    defaultProvider: z.enum(COURIER_PROVIDERS),
    steadfastBaseUrl: z.string().trim().url("Enter a valid URL"),
    brandName: z.string().trim().min(1, "Brand name is required").max(80),
    hotline: z.string().trim().min(1, "Hotline is required").max(60),
    whatsappNumber: z.string().trim().min(1, "WhatsApp is required").max(40),
    email: z.string().trim().email("Enter a valid email"),
    address: z.string().trim().min(1, "Address is required").max(300),
    businessHours: z.string().trim().max(120),
    facebookUrl: optionalSocialUrl,
    instagramUrl: optionalSocialUrl,
    tiktokUrl: optionalSocialUrl,
    youtubeUrl: optionalSocialUrl,
    whatsappUrl: optionalSocialUrl,
    mapEnabled: z.boolean(),
    mapTitle: z.string().trim().max(80),
    mapAddressLabel: z.string().trim().max(240),
    mapEmbedUrl: z.string().trim().max(2000),
    mapDirectionsUrl: z.string().trim().max(500),
    defaultLowStockThreshold: z.coerce.number().int().min(0).max(500),
    aiAssistantEnabled: z.boolean(),
  })
  .superRefine((val, ctx) => {
    const rawEmbed = val.mapEmbedUrl.trim();
    const parsedEmbed = rawEmbed ? parseGoogleMapsEmbedClient(rawEmbed) : null;
    if (rawEmbed && !parsedEmbed) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["mapEmbedUrl"],
        message:
          "Enter a valid HTTPS Google Maps embed URL or <iframe> code (www.google.com/maps/embed).",
      });
    }
    if (val.mapEnabled && !parsedEmbed) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["mapEmbedUrl"],
        message:
          "A valid HTTPS Google Maps embed URL is required when Show Map on Storefront is enabled.",
      });
    }
    if (!isValidGoogleMapsDirectionsClient(val.mapDirectionsUrl)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["mapDirectionsUrl"],
        message: "Enter a valid HTTPS Google Maps directions link.",
      });
    }
  });

type StoreSettingsForm = z.infer<typeof storeSettingsSchema>;

const protectionSchema = z.object({
  turnstileEnabled: z.boolean(),
  maxQtyPerVariant: z.coerce.number().int().min(1).max(50),
  maxItemsPerOrder: z.coerce.number().int().min(1).max(100),
  maxOpenPendingPerPhone: z.coerce.number().int().min(1).max(20),
  pendingAutoCancelHours: z.coerce.number().int().min(1).max(168),
  riskReviewThreshold: z.coerce.number().int().min(1).max(100),
  requireAdvanceForFlagged: z.boolean(),
  ordersPerPhonePerHour: z.coerce.number().int().min(1).max(100),
  ordersPerIpPerHour: z.coerce.number().int().min(1).max(500),
  ordersCooldownSeconds: z.coerce.number().int().min(0).max(600),
});

type ProtectionForm = z.infer<typeof protectionSchema>;

const blocklistCreateSchema = z
  .object({
    type: z.enum(BLOCKLIST_TYPES),
    value: z.string().trim().min(3, "Value is required").max(160),
    reason: z.string().trim().max(300).optional(),
    expiresAt: z.string().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.type === "ip_hash" && !val.expiresAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["expiresAt"],
        message: "Expiry date is required for IP hash entries.",
      });
    }
    if (val.type === "phone" && !BD_PHONE_REGEX.test(val.value)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["value"],
        message: "Enter a valid BD phone number (01XXXXXXXXX).",
      });
    }
  });

type BlocklistCreateForm = z.infer<typeof blocklistCreateSchema>;

const brandAssetSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (v) =>
      v === "" ||
      v.startsWith("/brand/") ||
      v.startsWith("/demo/") ||
      /^https:\/\/.+/i.test(v),
    "Enter an HTTPS URL, /brand/ path, or leave blank",
  );

const brandSettingsSchema = z.object({
  siteName: z.string().trim().min(1, "Site name is required").max(80),
  siteTagline: z.string().trim().max(160),
  headerLogoUrl: brandAssetSchema,
  footerLogoUrl: brandAssetSchema,
  faviconUrl: brandAssetSchema,
  ogImageUrl: brandAssetSchema,
  announcementText: z.string().trim().max(160),
});

type BrandSettingsForm = z.infer<typeof brandSettingsSchema>;

export default function SettingsPage() {
  const [tab, setTab] = useState<
    "store" | "brand" | "protection" | "blocklist" | "security"
  >("store");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const t = new URLSearchParams(window.location.search).get("tab");
    if (
      t === "store" ||
      t === "brand" ||
      t === "protection" ||
      t === "blocklist" ||
      t === "security"
    ) {
      setTab(t);
    }
  }, []);
  const [loading, setLoading] = useState(true);
  const [savingStore, setSavingStore] = useState(false);
  const [savingBrand, setSavingBrand] = useState(false);
  const [savingProtection, setSavingProtection] = useState(false);

  const [blocklist, setBlocklist] = useState<AdminBlocklistItemDto[]>([]);
  const [blMeta, setBlMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [blPage, setBlPage] = useState(1);
  const [blFilter, setBlFilter] = useState("all");
  const [addingBlock, setAddingBlock] = useState(false);
  const [removingBlockId, setRemovingBlockId] = useState<string | null>(null);

  const storeForm = useForm<StoreSettingsForm>({
    resolver: zodResolver(storeSettingsSchema) as never,
    defaultValues: {
      insideDhakaTaka: 60,
      outsideDhakaTaka: 120,
      freeDeliveryThresholdTaka: "",
      codEnabled: true,
      bkashManualEnabled: true,
      bkashNumber: "01700000000",
      bkashInstructions: "Send Money to our bKash Personal number.",
      defaultProvider: "steadfast",
      steadfastBaseUrl: "https://portal.packzy.com/api/v1",
      brandName: "HeFly",
      hotline: "+8809612-345678",
      whatsappNumber: "+8801700000000",
      email: "support@hefly.shop",
      address: "Dhaka, Bangladesh",
      businessHours: "Daily, 10:00 AM – 10:00 PM",
      facebookUrl: "",
      instagramUrl: "",
      tiktokUrl: "",
      youtubeUrl: "",
      whatsappUrl: "",
      mapEnabled: false,
      mapTitle: "Visit HeFly",
      mapAddressLabel: "",
      mapEmbedUrl: "",
      mapDirectionsUrl: "",
      defaultLowStockThreshold: 5,
      aiAssistantEnabled: true,
    },
  });

  const protectionForm = useForm<ProtectionForm>({
    resolver: zodResolver(protectionSchema) as never,
    defaultValues: {
      turnstileEnabled: false,
      maxQtyPerVariant: 5,
      maxItemsPerOrder: 15,
      maxOpenPendingPerPhone: 2,
      pendingAutoCancelHours: 24,
      riskReviewThreshold: 50,
      requireAdvanceForFlagged: false,
      ordersPerPhonePerHour: 3,
      ordersPerIpPerHour: 10,
      ordersCooldownSeconds: 45,
    },
  });

  const blockForm = useForm<BlocklistCreateForm>({
    resolver: zodResolver(blocklistCreateSchema),
    defaultValues: {
      type: "phone",
      value: "",
      reason: "",
      expiresAt: "",
    },
  });

  const brandForm = useForm<BrandSettingsForm>({
    resolver: zodResolver(brandSettingsSchema),
    defaultValues: {
      siteName: "HeFly",
      siteTagline: "Everyday Menswear Built Right.",
      headerLogoUrl: "",
      footerLogoUrl: "",
      faviconUrl: "",
      ogImageUrl: "",
      announcementText: "",
    },
  });

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminApiFetch<AdminSettingsPayload>("/settings");
      const dc = data.delivery_charges;
      const pm = data.payment_methods;
      const cr = data.courier;
      const sc = data.shop_contact;
      const inv = data.inventory;
      const ai = data.ai_assistant;
      const op = data.order_protection;
      const br = data.brand;

      storeForm.reset({
        insideDhakaTaka: dc ? Math.round(dc.insideDhakaPaisa / 100) : 60,
        outsideDhakaTaka: dc ? Math.round(dc.outsideDhakaPaisa / 100) : 120,
        freeDeliveryThresholdTaka:
          dc?.freeDeliveryThresholdPaisa !== null &&
          dc?.freeDeliveryThresholdPaisa !== undefined
            ? String(Math.round(dc.freeDeliveryThresholdPaisa / 100))
            : "",
        codEnabled: pm?.codEnabled ?? true,
        bkashManualEnabled: pm?.bkashManualEnabled ?? true,
        bkashNumber: pm?.bkashNumber ?? "01700000000",
        bkashInstructions:
          pm?.bkashInstructions ?? "Send Money to our bKash Personal number.",
        defaultProvider: cr?.defaultProvider ?? "steadfast",
        steadfastBaseUrl:
          cr?.steadfastBaseUrl ?? "https://portal.packzy.com/api/v1",
        brandName: sc?.brandName ?? "HeFly",
        hotline: sc?.hotline ?? "+8809612-345678",
        whatsappNumber: sc?.whatsappNumber ?? "+8801700000000",
        email: sc?.email ?? "support@hefly.shop",
        address: sc?.address ?? "Dhaka, Bangladesh",
        businessHours: sc?.businessHours ?? "Daily, 10:00 AM – 10:00 PM",
        facebookUrl: sc?.facebookUrl ?? "",
        instagramUrl: sc?.instagramUrl ?? "",
        tiktokUrl: sc?.tiktokUrl ?? "",
        youtubeUrl: sc?.youtubeUrl ?? "",
        whatsappUrl: sc?.whatsappUrl ?? "",
        mapEnabled: sc?.mapEnabled ?? false,
        mapTitle: sc?.mapTitle ?? "Visit HeFly",
        mapAddressLabel: sc?.mapAddressLabel ?? "",
        mapEmbedUrl: sc?.mapEmbedUrl ?? "",
        mapDirectionsUrl: sc?.mapDirectionsUrl ?? "",
        defaultLowStockThreshold: inv?.defaultLowStockThreshold ?? 5,
        aiAssistantEnabled: ai?.enabled ?? true,
      });

      protectionForm.reset({
        turnstileEnabled: op?.turnstileEnabled ?? false,
        maxQtyPerVariant: op?.maxQtyPerVariant ?? 5,
        maxItemsPerOrder: op?.maxItemsPerOrder ?? 15,
        maxOpenPendingPerPhone: op?.maxOpenPendingPerPhone ?? 2,
        pendingAutoCancelHours: op?.pendingAutoCancelHours ?? 24,
        riskReviewThreshold: op?.riskReviewThreshold ?? 50,
        requireAdvanceForFlagged: op?.requireAdvanceForFlagged ?? false,
        ordersPerPhonePerHour: op?.rateLimits?.ordersPerPhonePerHour ?? 3,
        ordersPerIpPerHour: op?.rateLimits?.ordersPerIpPerHour ?? 10,
        ordersCooldownSeconds: op?.rateLimits?.ordersCooldownSeconds ?? 45,
      });

      brandForm.reset({
        siteName: br?.siteName ?? sc?.brandName ?? "HeFly",
        siteTagline: br?.siteTagline ?? "Everyday Menswear Built Right.",
        headerLogoUrl: br?.headerLogoUrl ?? "",
        footerLogoUrl: br?.footerLogoUrl ?? "",
        faviconUrl: br?.faviconUrl ?? "",
        ogImageUrl: br?.ogImageUrl ?? "",
        announcementText: br?.announcementText ?? "",
      });
    } catch (err) {
      toast.error(
        err instanceof AdminApiError ? err.message : "Failed to load settings.",
      );
    } finally {
      setLoading(false);
    }
  }, [brandForm, protectionForm, storeForm]);

  const loadBlocklist = useCallback(async () => {
    try {
      const sp = new URLSearchParams();
      sp.set("page", String(blPage));
      sp.set("limit", "20");
      if (blFilter !== "all") sp.set("type", blFilter);
      const res = await adminApiFetch<{
        items: AdminBlocklistItemDto[];
        meta: PaginationMeta;
      }>(`/blocklist?${sp.toString()}`);
      setBlocklist(res.items);
      setBlMeta(res.meta);
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Failed to load blocklist.",
      );
    }
  }, [blFilter, blPage]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    if (tab === "blocklist") {
      void loadBlocklist();
    }
  }, [tab, loadBlocklist]);

  async function saveStore(values: StoreSettingsForm) {
    setSavingStore(true);
    try {
      const freeThreshold =
        values.freeDeliveryThresholdTaka &&
        Number(values.freeDeliveryThresholdTaka) > 0
          ? Math.round(Number(values.freeDeliveryThresholdTaka) * 100)
          : null;

      await adminApiFetch("/settings", {
        method: "PATCH",
        body: JSON.stringify({
          delivery_charges: {
            insideDhakaPaisa: values.insideDhakaTaka * 100,
            outsideDhakaPaisa: values.outsideDhakaTaka * 100,
            freeDeliveryThresholdPaisa: freeThreshold,
          },
          payment_methods: {
            codEnabled: values.codEnabled,
            bkashManualEnabled: values.bkashManualEnabled,
            onlineEnabled: false,
            bkashNumber: values.bkashNumber,
            bkashInstructions: values.bkashInstructions,
          },
          courier: {
            defaultProvider: values.defaultProvider,
            steadfastBaseUrl: values.steadfastBaseUrl,
          },
          shop_contact: {
            brandName: values.brandName,
            hotline: values.hotline,
            whatsappNumber: values.whatsappNumber,
            email: values.email,
            address: values.address,
            businessHours: values.businessHours,
            facebookUrl: values.facebookUrl,
            instagramUrl: values.instagramUrl,
            tiktokUrl: values.tiktokUrl,
            youtubeUrl: values.youtubeUrl,
            whatsappUrl: values.whatsappUrl,
            mapEnabled: values.mapEnabled,
            mapTitle: values.mapTitle.trim() || "Visit HeFly",
            mapAddressLabel: values.mapAddressLabel.trim(),
            mapEmbedUrl: values.mapEmbedUrl.trim()
              ? parseGoogleMapsEmbedClient(values.mapEmbedUrl)
              : null,
            mapDirectionsUrl: values.mapDirectionsUrl.trim() || null,
          },
          inventory: {
            defaultLowStockThreshold: values.defaultLowStockThreshold,
          },
          ai_assistant: {
            enabled: values.aiAssistantEnabled,
          },
        }),
      });
      toast.success("Store settings saved.");
    } catch (err) {
      toast.error(
        err instanceof AdminApiError ? err.message : "Failed to save settings.",
      );
    } finally {
      setSavingStore(false);
    }
  }

  async function saveBrand(values: BrandSettingsForm) {
    setSavingBrand(true);
    try {
      await adminApiFetch("/settings", {
        method: "PATCH",
        body: JSON.stringify({
          brand: {
            siteName: values.siteName,
            siteTagline: values.siteTagline,
            headerLogoUrl: values.headerLogoUrl.trim() || null,
            footerLogoUrl: values.footerLogoUrl.trim() || null,
            faviconUrl: values.faviconUrl.trim() || null,
            ogImageUrl: values.ogImageUrl.trim() || null,
            announcementText: values.announcementText.trim(),
          },
        }),
      });
      toast.success("Brand & logo settings saved and storefront revalidated.");
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Failed to save brand settings.",
      );
    } finally {
      setSavingBrand(false);
    }
  }

  async function saveProtection(values: ProtectionForm) {
    setSavingProtection(true);
    try {
      await adminApiFetch("/settings", {
        method: "PATCH",
        body: JSON.stringify({
          order_protection: {
            turnstileEnabled: values.turnstileEnabled,
            maxQtyPerVariant: values.maxQtyPerVariant,
            maxItemsPerOrder: values.maxItemsPerOrder,
            maxOpenPendingPerPhone: values.maxOpenPendingPerPhone,
            pendingAutoCancelHours: values.pendingAutoCancelHours,
            riskReviewThreshold: values.riskReviewThreshold,
            requireAdvanceForFlagged: values.requireAdvanceForFlagged,
            rateLimits: {
              ordersPerPhonePerHour: values.ordersPerPhonePerHour,
              ordersPerIpPerHour: values.ordersPerIpPerHour,
              ordersCooldownSeconds: values.ordersCooldownSeconds,
            },
          },
        }),
      });
      toast.success("Order protection rules saved.");
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Failed to save order protection settings.",
      );
    } finally {
      setSavingProtection(false);
    }
  }

  async function addBlocklistEntry(values: BlocklistCreateForm) {
    setAddingBlock(true);
    try {
      await adminApiFetch("/blocklist", {
        method: "POST",
        body: JSON.stringify({
          type: values.type,
          value: values.value,
          reason: values.reason?.trim() || undefined,
          expiresAt: values.expiresAt
            ? new Date(values.expiresAt).toISOString()
            : null,
        }),
      });
      toast.success("Added to blocklist.");
      blockForm.reset({
        type: values.type,
        value: "",
        reason: "",
        expiresAt: "",
      });
      await loadBlocklist();
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Failed to add blocklist entry.",
      );
    } finally {
      setAddingBlock(false);
    }
  }

  async function removeBlocklistEntry(id: string) {
    setRemovingBlockId(id);
    try {
      await adminApiFetch(`/blocklist/${id}`, { method: "DELETE" });
      toast.success("Removed from blocklist.");
      await loadBlocklist();
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Failed to remove blocklist entry.",
      );
    } finally {
      setRemovingBlockId(null);
    }
  }

  const blockType = blockForm.watch("type");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Configuration
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Settings &amp; Order Protection
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Delivery charges, COD/bKash config, anti-fake-order rules &amp;
            blocklist
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={tab === "store" ? "default" : "outline"}
            onClick={() => setTab("store")}
          >
            Store Settings
          </Button>
          <Button
            type="button"
            variant={tab === "brand" ? "default" : "outline"}
            onClick={() => setTab("brand")}
          >
            Brand &amp; Logos
          </Button>
          <Button
            type="button"
            variant={tab === "protection" ? "default" : "outline"}
            onClick={() => setTab("protection")}
          >
            Order Protection
          </Button>
          <Button
            type="button"
            variant={tab === "blocklist" ? "default" : "outline"}
            onClick={() => setTab("blocklist")}
          >
            Blocklist
          </Button>
          <Button
            type="button"
            variant={tab === "security" ? "default" : "outline"}
            onClick={() => setTab("security")}
          >
            <KeyRound className="size-3.5" strokeWidth={1.9} />
            <span>Security</span>
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white flex items-center justify-center py-12 text-xs text-slate-500 gap-2 shadow-sm">
          <Loader2 className="size-4 animate-spin text-indigo-600" strokeWidth={2} />
          <span>Loading settings...</span>
        </div>
      ) : tab === "store" ? (
        <form
          onSubmit={storeForm.handleSubmit(saveStore)}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Delivery & Inventory */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2.5">
                Delivery &amp; Inventory
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="st-dhk">Inside Dhaka (৳ BDT)</Label>
                  <Input
                    id="st-dhk"
                    type="number"
                    className="mt-1.5"
                    {...storeForm.register("insideDhakaTaka")}
                  />
                </div>
                <div>
                  <Label htmlFor="st-out">Outside Dhaka (৳ BDT)</Label>
                  <Input
                    id="st-out"
                    type="number"
                    className="mt-1.5"
                    {...storeForm.register("outsideDhakaTaka")}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="st-free">Free Delivery Threshold (৳)</Label>
                  <Input
                    id="st-free"
                    type="number"
                    placeholder="Optional"
                    className="mt-1.5"
                    {...storeForm.register("freeDeliveryThresholdTaka")}
                  />
                </div>
                <div>
                  <Label htmlFor="st-low">Default Low-Stock Alert</Label>
                  <Input
                    id="st-low"
                    type="number"
                    className="mt-1.5"
                    {...storeForm.register("defaultLowStockThreshold")}
                  />
                </div>
              </div>

              <div className="border-t border-border pt-3 space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider">
                  Courier Adapter
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <Label>Default Courier</Label>
                    <Select
                      value={storeForm.watch("defaultProvider")}
                      onValueChange={(v) =>
                        storeForm.setValue(
                          "defaultProvider",
                          (v as CourierProviderName) || "steadfast",
                        )
                      }
                    >
                      <SelectTrigger className="mt-1.5 w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {COURIER_PROVIDERS.map((p) => (
                          <SelectItem key={p} value={p}>
                            {p.toUpperCase()}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="st-sf-url">Steadfast Base URL</Label>
                    <Input
                      id="st-sf-url"
                      className="mt-1.5"
                      {...storeForm.register("steadfastBaseUrl")}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Payments */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2.5">
                Phase 1 Payment Methods
              </h2>
              <div className="space-y-2">
                <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-bold uppercase">
                  <Checkbox
                    checked={storeForm.watch("codEnabled")}
                    onCheckedChange={(c) =>
                      storeForm.setValue("codEnabled", Boolean(c))
                    }
                  />
                  <span>Cash on Delivery (COD) Enabled</span>
                </label>
                <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-bold uppercase">
                  <Checkbox
                    checked={storeForm.watch("bkashManualEnabled")}
                    onCheckedChange={(c) =>
                      storeForm.setValue("bkashManualEnabled", Boolean(c))
                    }
                  />
                  <span>bKash Manual Send-Money Enabled</span>
                </label>
                <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-bold uppercase">
                  <Checkbox
                    checked={storeForm.watch("aiAssistantEnabled")}
                    onCheckedChange={(c) =>
                      storeForm.setValue("aiAssistantEnabled", Boolean(c))
                    }
                  />
                  <span>Shop AI Shopping Assistant Enabled</span>
                </label>
              </div>
              <div>
                <Label htmlFor="st-bk-num">bKash Merchant / Personal No.</Label>
                <Input
                  id="st-bk-num"
                  className="mt-1.5"
                  {...storeForm.register("bkashNumber")}
                />
              </div>
              <div>
                <Label htmlFor="st-bk-inst">bKash Customer Instructions</Label>
                <Textarea
                  id="st-bk-inst"
                  rows={3}
                  className="mt-1.5"
                  {...storeForm.register("bkashInstructions")}
                />
              </div>
            </section>
          </div>

          {/* Store & Social Contact */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-5">
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2.5">
              Store &amp; Social Contact
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <Label htmlFor="st-brand">Brand Name</Label>
                <Input
                  id="st-brand"
                  className="mt-1.5"
                  {...storeForm.register("brandName")}
                />
              </div>
              <div>
                <Label htmlFor="st-hotline">Customer Hotline Phone</Label>
                <Input
                  id="st-hotline"
                  className="mt-1.5"
                  {...storeForm.register("hotline")}
                />
              </div>
              <div>
                <Label htmlFor="st-email">Support Email</Label>
                <Input
                  id="st-email"
                  type="email"
                  className="mt-1.5"
                  {...storeForm.register("email")}
                />
              </div>
              <div>
                <Label htmlFor="st-hours">Business Hours</Label>
                <Input
                  id="st-hours"
                  placeholder="Daily, 10:00 AM – 10:00 PM"
                  className="mt-1.5"
                  {...storeForm.register("businessHours")}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="st-addr">Store / Office Address</Label>
              <Input
                id="st-addr"
                className="mt-1.5"
                {...storeForm.register("address")}
              />
            </div>

            <div className="border-t border-border pt-4 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider">
                Social Media Links
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <Label htmlFor="st-fb">Facebook URL</Label>
                  <Input
                    id="st-fb"
                    placeholder="https://facebook.com/..."
                    className="mt-1.5"
                    {...storeForm.register("facebookUrl")}
                  />
                  {storeForm.formState.errors.facebookUrl && (
                    <p className="mt-1 text-xs text-destructive">
                      {storeForm.formState.errors.facebookUrl.message}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="st-ig">Instagram URL</Label>
                  <Input
                    id="st-ig"
                    placeholder="https://instagram.com/..."
                    className="mt-1.5"
                    {...storeForm.register("instagramUrl")}
                  />
                  {storeForm.formState.errors.instagramUrl && (
                    <p className="mt-1 text-xs text-destructive">
                      {storeForm.formState.errors.instagramUrl.message}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="st-tt">TikTok URL</Label>
                  <Input
                    id="st-tt"
                    placeholder="https://tiktok.com/@..."
                    className="mt-1.5"
                    {...storeForm.register("tiktokUrl")}
                  />
                  {storeForm.formState.errors.tiktokUrl && (
                    <p className="mt-1 text-xs text-destructive">
                      {storeForm.formState.errors.tiktokUrl.message}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="st-yt">YouTube URL</Label>
                  <Input
                    id="st-yt"
                    placeholder="https://youtube.com/@..."
                    className="mt-1.5"
                    {...storeForm.register("youtubeUrl")}
                  />
                  {storeForm.formState.errors.youtubeUrl && (
                    <p className="mt-1 text-xs text-destructive">
                      {storeForm.formState.errors.youtubeUrl.message}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="st-wa">WhatsApp Number</Label>
                  <Input
                    id="st-wa"
                    placeholder="+8801700000000"
                    className="mt-1.5"
                    {...storeForm.register("whatsappNumber")}
                  />
                </div>
                <div>
                  <Label htmlFor="st-wa-url">WhatsApp Link URL (Optional)</Label>
                  <Input
                    id="st-wa-url"
                    placeholder="https://wa.me/88017..."
                    className="mt-1.5"
                    {...storeForm.register("whatsappUrl")}
                  />
                  {storeForm.formState.errors.whatsappUrl && (
                    <p className="mt-1 text-xs text-destructive">
                      {storeForm.formState.errors.whatsappUrl.message}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Location & Google Maps */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex size-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <MapPin className="size-4" strokeWidth={2} />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Location &amp; Google Maps
                  </h2>
                  <p className="text-xs text-slate-500">
                    Controls the compact store map in Storefront Footer &amp; Contact page
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Badge
                  variant={storeForm.watch("mapEnabled") ? "success" : "secondary"}
                >
                  {storeForm.watch("mapEnabled") ? "Visible" : "Hidden"}
                </Badge>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    storeForm.setValue("mapEnabled", false);
                    storeForm.setValue("mapEmbedUrl", "");
                    storeForm.setValue("mapDirectionsUrl", "");
                    storeForm.setValue("mapAddressLabel", "");
                  }}
                >
                  Clear Map
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-bold uppercase text-slate-700">
                <Checkbox
                  checked={storeForm.watch("mapEnabled")}
                  onCheckedChange={(c) =>
                    storeForm.setValue("mapEnabled", Boolean(c))
                  }
                />
                <span>Show Map on Storefront</span>
              </label>

              {!storeForm.watch("mapEnabled") &&
                Boolean(
                  parseGoogleMapsEmbedClient(
                    storeForm.watch("mapEmbedUrl") || "",
                  ),
                ) && (
                  <div
                    role="status"
                    className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-900"
                  >
                    Map URL is saved, but currently hidden on Storefront. Turn
                    on &lsquo;Show Map on Storefront&rsquo; and click Save Store
                    Settings to display it in the Footer.
                  </div>
                )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="st-map-title">Location Title</Label>
                <Input
                  id="st-map-title"
                  placeholder="Visit HeFly"
                  className="mt-1.5"
                  {...storeForm.register("mapTitle")}
                />
              </div>
              <div>
                <Label htmlFor="st-map-addr">Display Address Label</Label>
                <Input
                  id="st-map-addr"
                  placeholder="Banani, Road 11, Dhaka 1213"
                  className="mt-1.5"
                  {...storeForm.register("mapAddressLabel")}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="st-map-embed">
                  Google Maps Embed Code or URL
                </Label>
                <Textarea
                  id="st-map-embed"
                  rows={3}
                  placeholder='Paste Google Maps <iframe> snippet or https://www.google.com/maps/embed?pb=...'
                  className="mt-1.5"
                  value={storeForm.watch("mapEmbedUrl")}
                  onChange={(e) => {
                    const raw = e.target.value;
                    const extracted = parseGoogleMapsEmbedClient(raw);
                    storeForm.setValue(
                      "mapEmbedUrl",
                      extracted && /<iframe/i.test(raw) ? extracted : raw,
                      { shouldValidate: true },
                    );
                  }}
                />
                {storeForm.formState.errors.mapEmbedUrl && (
                  <p className="mt-1 text-xs text-rose-600">
                    {storeForm.formState.errors.mapEmbedUrl.message}
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="st-map-dir">
                  Directions Link (Optional)
                </Label>
                <Input
                  id="st-map-dir"
                  placeholder="https://maps.google.com/?q=..."
                  className="mt-1.5"
                  {...storeForm.register("mapDirectionsUrl")}
                />
                {storeForm.formState.errors.mapDirectionsUrl && (
                  <p className="mt-1 text-xs text-rose-600">
                    {storeForm.formState.errors.mapDirectionsUrl.message}
                  </p>
                )}
              </div>
            </div>

            {(() => {
              const previewUrl = parseGoogleMapsEmbedClient(
                storeForm.watch("mapEmbedUrl") || "",
              );
              if (!previewUrl) return null;
              const previewTitle =
                storeForm.watch("mapTitle")?.trim() || "VISIT HEFLY";
              const previewAddr =
                storeForm.watch("mapAddressLabel")?.trim() ||
                storeForm.watch("address")?.trim() ||
                "";
              const previewHours =
                storeForm.watch("businessHours")?.trim() || "";
              const rawDir = storeForm.watch("mapDirectionsUrl")?.trim();
              const previewDir =
                rawDir && isValidGoogleMapsDirectionsClient(rawDir)
                  ? rawDir
                  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(previewAddr || "HeFly Bangladesh")}`;

              return (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-600">
                    Live Map Preview (Storefront Footer Size)
                  </p>
                  <div className="max-w-[400px] rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                        <MapPin className="size-4" strokeWidth={2} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-extrabold uppercase tracking-wider text-slate-900">
                          {previewTitle}
                        </p>
                        {previewAddr && (
                          <p className="truncate text-[11px] text-slate-500">
                            {previewAddr}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5 h-[145px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                      <iframe
                        src={previewUrl}
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                        title={previewTitle}
                        className="h-full w-full border-0"
                        allowFullScreen
                      />
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <a
                        href={previewDir}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-slate-900 hover:underline"
                      >
                        <span>Open in Google Maps</span>
                        <ArrowUpRight className="size-3" strokeWidth={2.2} />
                      </a>
                      {previewHours && (
                        <span className="text-slate-500">{previewHours}</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="flex justify-end">
              <Button type="submit" disabled={savingStore}>
                {savingStore ? (
                  <Loader2 className="size-4 animate-spin" strokeWidth={2} />
                ) : (
                  <Save className="size-4" strokeWidth={1.9} />
                )}
                <span>Save Store Settings</span>
              </Button>
            </div>
          </section>
        </form>
      ) : tab === "brand" ? (
        <form
          onSubmit={brandForm.handleSubmit(saveBrand)}
          className="space-y-4"
        >
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex size-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Palette className="size-4" strokeWidth={2} />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Brand Identity &amp; Logos
                  </h2>
                  <p className="text-xs text-slate-500">
                    Customize storefront logos, favicon, OG image, and tagline. Blank falls back to static hefly-web-kit / Cormorant Garamond wordmark.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  brandForm.setValue("headerLogoUrl", "/brand/logo-navy.svg");
                  brandForm.setValue("footerLogoUrl", "/brand/logo-navy.svg");
                  brandForm.setValue("faviconUrl", "/brand/favicon-32.png");
                  brandForm.setValue("ogImageUrl", "/brand/social-1080.png");
                  toast.success("Loaded default hefly-web-kit brand assets.");
                }}
              >
                <RotateCcw className="size-3.5" strokeWidth={1.9} />
                <span>Use Default Brand Kit</span>
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="br-name">Site Name</Label>
                <Input
                  id="br-name"
                  className="mt-1.5"
                  {...brandForm.register("siteName")}
                />
                {brandForm.formState.errors.siteName && (
                  <p className="mt-1 text-xs text-rose-600">
                    {brandForm.formState.errors.siteName.message}
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="br-tagline">Site Tagline</Label>
                <Input
                  id="br-tagline"
                  className="mt-1.5"
                  {...brandForm.register("siteTagline")}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="br-ann">
                Top Announcement Text (Optional — leave blank to hide)
              </Label>
              <Input
                id="br-ann"
                placeholder="e.g. Free nationwide delivery on orders over ৳3,000"
                className="mt-1.5"
                {...brandForm.register("announcementText")}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="space-y-1.5">
                <ImageUploader
                  folder="brand"
                  label="Header Logo (PNG/WebP/JPG or /brand/logo-navy.svg)"
                  value={brandForm.watch("headerLogoUrl")}
                  onChange={(url) =>
                    brandForm.setValue("headerLogoUrl", url, {
                      shouldValidate: true,
                    })
                  }
                />
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  onClick={() => brandForm.setValue("headerLogoUrl", "")}
                >
                  Reset to Cormorant Wordmark
                </Button>
              </div>

              <div className="space-y-1.5">
                <ImageUploader
                  folder="brand"
                  label="Footer Logo (Optional)"
                  value={brandForm.watch("footerLogoUrl")}
                  onChange={(url) =>
                    brandForm.setValue("footerLogoUrl", url, {
                      shouldValidate: true,
                    })
                  }
                />
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  onClick={() => brandForm.setValue("footerLogoUrl", "")}
                >
                  Reset to Cormorant Wordmark
                </Button>
              </div>

              <div className="space-y-1.5">
                <ImageUploader
                  folder="brand"
                  label="Favicon (32x32 or 96x96 PNG)"
                  value={brandForm.watch("faviconUrl")}
                  onChange={(url) =>
                    brandForm.setValue("faviconUrl", url, {
                      shouldValidate: true,
                    })
                  }
                />
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  onClick={() =>
                    brandForm.setValue("faviconUrl", "/brand/favicon-32.png")
                  }
                >
                  Reset to Default Favicon
                </Button>
              </div>

              <div className="space-y-1.5">
                <ImageUploader
                  folder="brand"
                  label="Social / OG Share Image (1080x1080+)"
                  value={brandForm.watch("ogImageUrl")}
                  onChange={(url) =>
                    brandForm.setValue("ogImageUrl", url, {
                      shouldValidate: true,
                    })
                  }
                />
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  onClick={() =>
                    brandForm.setValue("ogImageUrl", "/brand/social-1080.png")
                  }
                >
                  Reset to Default OG Image
                </Button>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={savingBrand}>
                {savingBrand ? (
                  <Loader2 className="size-4 animate-spin" strokeWidth={2} />
                ) : (
                  <Save className="size-4" strokeWidth={1.9} />
                )}
                <span>Save Brand &amp; Logos</span>
              </Button>
            </div>
          </section>
        </form>
      ) : tab === "protection" ? (
        <form
          onSubmit={protectionForm.handleSubmit(saveProtection)}
          className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-5"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <ShieldAlert className="size-4 text-rose-600" strokeWidth={2} />
            <h2 className="text-sm font-bold text-slate-900">
              Anti-Fake-Order &amp; Abuse Protection (§13)
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <Label htmlFor="op-max-qty">Max Qty Per Variant</Label>
              <Input
                id="op-max-qty"
                type="number"
                className="mt-1.5"
                {...protectionForm.register("maxQtyPerVariant")}
              />
            </div>
            <div>
              <Label htmlFor="op-max-items">Max Total Items Per Order</Label>
              <Input
                id="op-max-items"
                type="number"
                className="mt-1.5"
                {...protectionForm.register("maxItemsPerOrder")}
              />
            </div>
            <div>
              <Label htmlFor="op-open">Max Open Pending Per Phone</Label>
              <Input
                id="op-open"
                type="number"
                className="mt-1.5"
                {...protectionForm.register("maxOpenPendingPerPhone")}
              />
            </div>
            <div>
              <Label htmlFor="op-exp">Pending Auto-Cancel (Hours)</Label>
              <Input
                id="op-exp"
                type="number"
                className="mt-1.5"
                {...protectionForm.register("pendingAutoCancelHours")}
              />
            </div>
            <div>
              <Label htmlFor="op-risk">Risk Review Threshold (1-100)</Label>
              <Input
                id="op-risk"
                type="number"
                className="mt-1.5"
                {...protectionForm.register("riskReviewThreshold")}
              />
            </div>
            <div>
              <Label htmlFor="op-pph">Orders Per Phone / Hour</Label>
              <Input
                id="op-pph"
                type="number"
                className="mt-1.5"
                {...protectionForm.register("ordersPerPhonePerHour")}
              />
            </div>
            <div>
              <Label htmlFor="op-iph">Orders Per IP / Hour</Label>
              <Input
                id="op-iph"
                type="number"
                className="mt-1.5"
                {...protectionForm.register("ordersPerIpPerHour")}
              />
            </div>
            <div>
              <Label htmlFor="op-cool">Order Cooldown (Seconds)</Label>
              <Input
                id="op-cool"
                type="number"
                className="mt-1.5"
                {...protectionForm.register("ordersCooldownSeconds")}
              />
            </div>
          </div>

          <div className="space-y-2 border-t border-border pt-3">
            <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-bold uppercase">
              <Checkbox
                checked={protectionForm.watch("turnstileEnabled")}
                onCheckedChange={(c) =>
                  protectionForm.setValue("turnstileEnabled", Boolean(c))
                }
              />
              <span>Require Cloudflare Turnstile Verification</span>
            </label>
            <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-bold uppercase">
              <Checkbox
                checked={protectionForm.watch("requireAdvanceForFlagged")}
                onCheckedChange={(c) =>
                  protectionForm.setValue(
                    "requireAdvanceForFlagged",
                    Boolean(c),
                  )
                }
              />
              <span>Flag High-Risk COD Orders for Advance Call</span>
            </label>
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={savingProtection}>
              {savingProtection ? (
                <Loader2 className="size-4 animate-spin" strokeWidth={2} />
              ) : (
                <Save className="size-4" strokeWidth={1.9} />
              )}
              <span>Save Protection Rules</span>
            </Button>
          </div>
        </form>
      ) : tab === "security" ? (
        <SecurityPasswordCard />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Add Blocklist Entry */}
          <form
            onSubmit={blockForm.handleSubmit(addBlocklistEntry)}
            className="lg:col-span-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-3 self-start"
          >
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2.5">
              Add Blocklist Entry
            </h2>

            <div>
              <Label>Type</Label>
              <Select
                value={blockType}
                onValueChange={(v) =>
                  blockForm.setValue("type", (v as BlocklistType) || "phone")
                }
              >
                <SelectTrigger className="mt-1.5 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BLOCKLIST_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t.replace("_", " ").toUpperCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="bl-val">Value *</Label>
              <Input
                id="bl-val"
                placeholder={
                  blockType === "phone"
                    ? "01712345678"
                    : blockType === "email"
                      ? "abuse@example.com"
                      : "sha256 hash"
                }
                className="mt-1.5"
                {...blockForm.register("value")}
              />
              {blockForm.formState.errors.value && (
                <p className="text-xs text-destructive mt-1">
                  {blockForm.formState.errors.value.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="bl-exp">
                Expires At {blockType === "ip_hash" ? "*" : "(Optional)"}
              </Label>
              <Input
                id="bl-exp"
                type="datetime-local"
                className="mt-1.5"
                {...blockForm.register("expiresAt")}
              />
              {blockForm.formState.errors.expiresAt && (
                <p className="text-xs text-destructive mt-1">
                  {blockForm.formState.errors.expiresAt.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="bl-reason">Reason</Label>
              <Input
                id="bl-reason"
                placeholder="Fake order / refused delivery"
                className="mt-1.5"
                {...blockForm.register("reason")}
              />
            </div>

            <Button type="submit" className="w-full" disabled={addingBlock}>
              {addingBlock ? (
                <Loader2 className="size-4 animate-spin" strokeWidth={2} />
              ) : (
                <Plus className="size-4" strokeWidth={1.9} />
              )}
              <span>Add to Blocklist</span>
            </Button>
          </form>

          {/* List */}
          <div className="lg:col-span-8 rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">
                Blocked Entries ({blMeta.total})
              </h2>
              <div className="w-44">
                <Select
                  value={blFilter}
                  onValueChange={(v) => {
                    setBlFilter(v || "all");
                    setBlPage(1);
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="All types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    {BLOCKLIST_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t.replace("_", " ").toUpperCase()}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {blocklist.length === 0 ? (
              <div className="py-12 text-center text-xs text-muted-foreground">
                Blocklist is empty.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {blocklist.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="uppercase">
                          {entry.type.replace("_", " ")}
                        </Badge>
                        <strong className="break-all">{entry.value}</strong>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {entry.reason || "No reason"} · Added{" "}
                        {new Date(entry.createdAt).toLocaleDateString()}
                        {entry.expiresAt
                          ? ` · Expires ${new Date(entry.expiresAt).toLocaleString()}`
                          : " · Permanent"}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={removingBlockId === entry.id}
                      onClick={() => void removeBlocklistEntry(entry.id)}
                    >
                      {removingBlockId === entry.id ? (
                        <Loader2 className="size-3.5 animate-spin" strokeWidth={2} />
                      ) : (
                        <Trash2 className="size-3.5" strokeWidth={1.9} />
                      )}
                      <span>Remove</span>
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {blMeta.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-xs">
                <span className="text-muted-foreground">
                  Page {blMeta.page} of {blMeta.totalPages}
                </span>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={blPage <= 1}
                    onClick={() => setBlPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={blPage >= blMeta.totalPages}
                    onClick={() => setBlPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
