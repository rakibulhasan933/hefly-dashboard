"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Bell,
  Loader2,
  Megaphone,
  Play,
  Save,
  ShieldCheck,
  ShoppingCart,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { AdminApiError, adminApiFetch } from "@/lib/api";
import {
  formatBdtPaisa,
  type AdminAbandonedCartRowDto,
  type AdminAbandonedCartsResponseDto,
  type AdminMarketingOverviewDto,
  type AdminNotificationLogRowDto,
  type AdminNotificationLogsResponseDto,
  type AdminSettingsPayload,
  type PaginationMeta,
} from "@/lib/contracts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Pagination } from "@/components/ui/pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const marketingFormSchema = z.object({
  gtmContainerId: z.string().trim().max(40).default(""),
  metaPixelId: z.string().trim().max(40).default(""),
  metaCapiAccessToken: z.string().trim().max(500).default(""),
  clearMetaCapiToken: z.boolean().default(false),
  metaTestEventCode: z.string().trim().max(60).default(""),
  ga4MeasurementId: z.string().trim().max(40).default(""),
  googleSiteVerification: z.string().trim().max(120).default(""),
  whatsappCloudEnabled: z.boolean().default(false),
  abandonedCartEnabled: z.boolean().default(true),
  abandonedCartDelayMinutes: z.coerce.number().int().min(5).max(10080).default(60),
});

type MarketingFormValues = z.infer<typeof marketingFormSchema>;

type MarketingTab = "tracking" | "campaigns" | "abandoned" | "notifications";

const EMPTY_META: PaginationMeta = {
  page: 1,
  limit: 20,
  total: 0,
  totalPages: 0,
};

function MarketingContent() {
  const router = useRouter();
  const sp = useSearchParams();
  const rawTab = sp.get("tab");
  const tab: MarketingTab =
    rawTab === "campaigns" || rawTab === "abandoned" || rawTab === "notifications"
      ? rawTab
      : "tracking";
  const pageParam = Math.max(1, Number.parseInt(sp.get("page") || "1", 10) || 1);
  const eventsPageParam = Math.max(
    1,
    Number.parseInt(sp.get("eventsPage") || "1", 10) || 1,
  );

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tokenConfigured, setTokenConfigured] = useState(false);

  const [overview, setOverview] = useState<AdminMarketingOverviewDto | null>(
    null,
  );
  const [abandonedCarts, setAbandonedCarts] = useState<
    AdminAbandonedCartRowDto[]
  >([]);
  const [abandonedMeta, setAbandonedMeta] =
    useState<PaginationMeta>(EMPTY_META);
  const [notifications, setNotifications] = useState<
    AdminNotificationLogRowDto[]
  >([]);
  const [notificationsMeta, setNotificationsMeta] =
    useState<PaginationMeta>(EMPTY_META);
  const [runningAbandoned, setRunningAbandoned] = useState(false);

  const pushNav = useCallback(
    (next: { tab?: MarketingTab; page?: number; eventsPage?: number }) => {
      const qs = new URLSearchParams(sp.toString());
      if (next.tab !== undefined) {
        if (next.tab === "tracking") qs.delete("tab");
        else qs.set("tab", next.tab);
        if (next.page === undefined) qs.delete("page");
        if (next.eventsPage === undefined) qs.delete("eventsPage");
      }
      if (next.page !== undefined) {
        if (next.page > 1) qs.set("page", String(next.page));
        else qs.delete("page");
      }
      if (next.eventsPage !== undefined) {
        if (next.eventsPage > 1) qs.set("eventsPage", String(next.eventsPage));
        else qs.delete("eventsPage");
      }
      const s = qs.toString();
      router.push(s ? `/marketing?${s}` : "/marketing");
    },
    [router, sp],
  );

  const form = useForm<MarketingFormValues>({
    resolver: zodResolver(marketingFormSchema) as never,
    defaultValues: {
      gtmContainerId: "",
      metaPixelId: "",
      metaCapiAccessToken: "",
      clearMetaCapiToken: false,
      metaTestEventCode: "",
      ga4MeasurementId: "",
      googleSiteVerification: "",
      whatsappCloudEnabled: false,
      abandonedCartEnabled: true,
      abandonedCartDelayMinutes: 60,
    },
  });

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminApiFetch<AdminSettingsPayload>("/settings");
      const m = data.marketing;
      setTokenConfigured(Boolean(m?.metaCapiAccessTokenSet));
      form.reset({
        gtmContainerId: m?.gtmContainerId ?? "",
        metaPixelId: m?.metaPixelId ?? "",
        metaCapiAccessToken: "",
        clearMetaCapiToken: false,
        metaTestEventCode: m?.metaTestEventCode ?? "",
        ga4MeasurementId: m?.ga4MeasurementId ?? "",
        googleSiteVerification: m?.googleSiteVerification ?? "",
        whatsappCloudEnabled: m?.whatsappCloudEnabled ?? false,
        abandonedCartEnabled: m?.abandonedCartEnabled ?? true,
        abandonedCartDelayMinutes: m?.abandonedCartDelayMinutes ?? 60,
      });
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Failed to load marketing settings.",
      );
    } finally {
      setLoading(false);
    }
  }, [form]);

  const loadTabData = useCallback(
    async (activeTab: MarketingTab, pg = pageParam, evPg = eventsPageParam) => {
      try {
        if (activeTab === "campaigns") {
          const res = await adminApiFetch<AdminMarketingOverviewDto>(
            `/marketing/overview?sourcesPage=${pg}&sourcesLimit=20&eventsPage=${evPg}&eventsLimit=20`,
          );
          setOverview(res);
        } else if (activeTab === "abandoned") {
          const res = await adminApiFetch<AdminAbandonedCartsResponseDto>(
            `/marketing/abandoned-carts?page=${pg}&limit=20`,
          );
          setAbandonedCarts(res.items ?? []);
          setAbandonedMeta(res.meta ?? EMPTY_META);
        } else if (activeTab === "notifications") {
          const res = await adminApiFetch<AdminNotificationLogsResponseDto>(
            `/marketing/notifications?page=${pg}&limit=20`,
          );
          setNotifications(res.items ?? []);
          setNotificationsMeta(res.meta ?? EMPTY_META);
        }
      } catch (err) {
        toast.error(
          err instanceof AdminApiError
            ? err.message
            : "Failed to load marketing data.",
        );
      }
    },
    [pageParam, eventsPageParam],
  );

  useEffect(() => {
    let active = true;
    adminApiFetch<AdminSettingsPayload>("/settings")
      .then((data) => {
        if (!active) return;
        const m = data.marketing;
        setTokenConfigured(Boolean(m?.metaCapiAccessTokenSet));
        form.reset({
          gtmContainerId: m?.gtmContainerId ?? "",
          metaPixelId: m?.metaPixelId ?? "",
          metaCapiAccessToken: "",
          clearMetaCapiToken: false,
          metaTestEventCode: m?.metaTestEventCode ?? "",
          ga4MeasurementId: m?.ga4MeasurementId ?? "",
          googleSiteVerification: m?.googleSiteVerification ?? "",
          whatsappCloudEnabled: m?.whatsappCloudEnabled ?? false,
          abandonedCartEnabled: m?.abandonedCartEnabled ?? true,
          abandonedCartDelayMinutes: m?.abandonedCartDelayMinutes ?? 60,
        });
      })
      .catch((err) => {
        if (active) {
          toast.error(
            err instanceof AdminApiError
              ? err.message
              : "Failed to load marketing settings.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [form]);

  useEffect(() => {
    if (tab !== "tracking") {
      void loadTabData(tab);
    }
  }, [tab, loadTabData]);

  async function onSubmitTracking(values: MarketingFormValues) {
    setSaving(true);
    try {
      const updated = await adminApiFetch<AdminSettingsPayload>("/settings", {
        method: "PATCH",
        body: JSON.stringify({
          marketing: {
            gtmContainerId: values.gtmContainerId.trim(),
            metaPixelId: values.metaPixelId.trim(),
            ...(values.metaCapiAccessToken.trim()
              ? { metaCapiAccessToken: values.metaCapiAccessToken.trim() }
              : {}),
            clearMetaCapiToken: values.clearMetaCapiToken,
            metaTestEventCode: values.metaTestEventCode.trim(),
            ga4MeasurementId: values.ga4MeasurementId.trim(),
            googleSiteVerification: values.googleSiteVerification.trim(),
            whatsappCloudEnabled: values.whatsappCloudEnabled,
            abandonedCartEnabled: values.abandonedCartEnabled,
            abandonedCartDelayMinutes: values.abandonedCartDelayMinutes,
          },
        }),
      });
      setTokenConfigured(Boolean(updated.marketing?.metaCapiAccessTokenSet));
      form.setValue("metaCapiAccessToken", "");
      form.setValue("clearMetaCapiToken", false);
      toast.success("Marketing & tracking settings saved.");
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Failed to save marketing settings.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function runAbandonedCheck() {
    setRunningAbandoned(true);
    try {
      const res = await adminApiFetch<{
        processedCount: number;
        skipped: boolean;
      }>("/marketing/abandoned-carts/run", {
        method: "POST",
      });
      if (res.skipped) {
        toast.info("Abandoned cart reminders are currently disabled.");
      } else {
        toast.success(
          `Processed ${res.processedCount} abandoned cart reminder(s).`,
        );
      }
      await loadTabData("abandoned");
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Failed to run abandoned cart check.",
      );
    } finally {
      setRunningAbandoned(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Growth
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Marketing &amp; Automation
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            GTM, Meta Pixel + CAPI deduplication, GA4, WhatsApp alerts &amp;
            abandoned carts
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={tab === "tracking" ? "default" : "outline"}
            onClick={() => pushNav({ tab: "tracking" })}
          >
            <Megaphone className="size-4" strokeWidth={1.9} />
            <span>Tracking &amp; SEO</span>
          </Button>
          <Button
            type="button"
            variant={tab === "campaigns" ? "default" : "outline"}
            onClick={() => pushNav({ tab: "campaigns" })}
          >
            <span>Campaign Sources</span>
          </Button>
          <Button
            type="button"
            variant={tab === "abandoned" ? "default" : "outline"}
            onClick={() => pushNav({ tab: "abandoned" })}
          >
            <ShoppingCart className="size-4" strokeWidth={1.9} />
            <span>Abandoned Carts</span>
          </Button>
          <Button
            type="button"
            variant={tab === "notifications" ? "default" : "outline"}
            onClick={() => pushNav({ tab: "notifications" })}
          >
            <Bell className="size-4" strokeWidth={1.9} />
            <span>Notification Log</span>
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white flex items-center justify-center py-12 text-xs text-slate-500 gap-2 shadow-sm">
          <Loader2 className="size-4 animate-spin text-indigo-600" strokeWidth={2} />
          <span>Loading marketing configuration...</span>
        </div>
      ) : tab === "tracking" ? (
        <form
          onSubmit={form.handleSubmit(onSubmitTracking)}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2.5">
                Pixels, Tag Manager &amp; Search Console
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="mk-gtm">Google Tag Manager ID</Label>
                  <Input
                    id="mk-gtm"
                    placeholder="GTM-XXXXXXX"
                    className="mt-1.5"
                    {...form.register("gtmContainerId")}
                  />
                </div>
                <div>
                  <Label htmlFor="mk-ga4">GA4 Measurement ID</Label>
                  <Input
                    id="mk-ga4"
                    placeholder="G-XXXXXXXXXX"
                    className="mt-1.5"
                    {...form.register("ga4MeasurementId")}
                  />
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">
                When a GTM Container ID is active, Shop pushes structured{" "}
                <code>dataLayer</code> events with <code>event_id</code> and
                suppresses direct Pixel/GA4 tags to prevent double-firing.
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="mk-pixel">Meta Pixel ID</Label>
                  <Input
                    id="mk-pixel"
                    placeholder="123456789012345"
                    className="mt-1.5"
                    {...form.register("metaPixelId")}
                  />
                </div>
                <div>
                  <Label htmlFor="mk-test">Meta Test Event Code</Label>
                  <Input
                    id="mk-test"
                    placeholder="TEST12345"
                    className="mt-1.5"
                    {...form.register("metaTestEventCode")}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="mk-capi">
                    Meta CAPI Access Token (Server-Only)
                  </Label>
                  {tokenConfigured && (
                    <Badge variant="outline">
                      <ShieldCheck className="size-3" strokeWidth={1.9} />
                      Token Configured
                    </Badge>
                  )}
                </div>
                <Input
                  id="mk-capi"
                  type="password"
                  autoComplete="off"
                  placeholder={
                    tokenConfigured
                      ? "Leave blank to keep existing token"
                      : "Paste Meta Conversions API token"
                  }
                  className="mt-1.5"
                  {...form.register("metaCapiAccessToken")}
                />
                {tokenConfigured && (
                  <label className="mt-2 flex min-h-8 cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                    <Checkbox
                      checked={form.watch("clearMetaCapiToken")}
                      onCheckedChange={(c) =>
                        form.setValue("clearMetaCapiToken", Boolean(c))
                      }
                    />
                    <span>Clear stored CAPI token on save</span>
                  </label>
                )}
              </div>

              <div>
                <Label htmlFor="mk-gsc">
                  Google Site Verification Meta Content
                </Label>
                <Input
                  id="mk-gsc"
                  placeholder="google-site-verification token value"
                  className="mt-1.5"
                  {...form.register("googleSiteVerification")}
                />
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4 self-start">
              <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2.5">
                WhatsApp Cloud &amp; Abandoned Cart Automation
              </h2>

              <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-bold uppercase">
                <Checkbox
                  checked={form.watch("whatsappCloudEnabled")}
                  onCheckedChange={(c) =>
                    form.setValue("whatsappCloudEnabled", Boolean(c))
                  }
                />
                <span>Enable Live WhatsApp Cloud API Delivery</span>
              </label>
              <p className="text-[11px] text-muted-foreground">
                Requires <code>WHATSAPP_CLOUD_ACCESS_TOKEN</code> and{" "}
                <code>WHATSAPP_PHONE_NUMBER_ID</code> in backend environment.
                When off or unset, templates log cleanly as{" "}
                <code>logged_dev</code>.
              </p>

              <div className="border-t border-border pt-3 space-y-3">
                <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-bold uppercase">
                  <Checkbox
                    checked={form.watch("abandonedCartEnabled")}
                    onCheckedChange={(c) =>
                      form.setValue("abandonedCartEnabled", Boolean(c))
                    }
                  />
                  <span>Enable Abandoned Cart Recovery</span>
                </label>

                <div>
                  <Label htmlFor="mk-delay">
                    Reminder Delay (Minutes Before Sending)
                  </Label>
                  <Input
                    id="mk-delay"
                    type="number"
                    className="mt-1.5 max-w-44"
                    {...form.register("abandonedCartDelayMinutes")}
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button type="button" variant="outline" className="mr-2" onClick={() => void loadSettings()}>
                  Reset
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? (
                    <Loader2 className="size-4 animate-spin" strokeWidth={2} />
                  ) : (
                    <Save className="size-4" strokeWidth={1.9} />
                  )}
                  <span>Save Marketing Settings</span>
                </Button>
              </div>
            </section>
          </div>
        </form>
      ) : tab === "campaigns" ? (
        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">
                Attribution Breakdown (UTM / FBCLID)
              </h2>
            </div>
            {!overview || overview.sources.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground">
                No attributed orders recorded yet.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Source</TableHead>
                    <TableHead>Campaign</TableHead>
                    <TableHead>FBCLID</TableHead>
                    <TableHead className="text-right">Orders</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {overview.sources.map((s, idx) => (
                    <TableRow key={`${s.source}-${s.campaign}-${idx}`}>
                      <TableCell className="font-bold">{s.source}</TableCell>
                      <TableCell className="text-xs">{s.campaign}</TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {s.hasFbclid ? "Yes" : "No"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {s.orderCount}
                      </TableCell>
                      <TableCell className="text-right font-bold tabular-nums">
                        {formatBdtPaisa(s.revenuePaisa)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </section>
          {overview?.sourcesMeta && (
            <Pagination
              page={overview.sourcesMeta.page}
              limit={overview.sourcesMeta.limit}
              total={overview.sourcesMeta.total}
              totalPages={overview.sourcesMeta.totalPages}
              onPageChange={(p) => pushNav({ page: p })}
            />
          )}

          <section className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">
                Recent CAPI &amp; Campaign Events
              </h2>
            </div>
            {!overview || overview.recentEvents.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground">
                No campaign events logged yet.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Event</TableHead>
                    <TableHead>Channel</TableHead>
                    <TableHead>Event ID</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Timestamp</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {overview.recentEvents.map((ev) => (
                    <TableRow key={ev.id}>
                      <TableCell className="font-bold">{ev.eventName}</TableCell>
                      <TableCell className="text-xs">{ev.channel}</TableCell>
                      <TableCell className="text-xs font-mono">
                        {ev.eventId}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="uppercase">
                          {ev.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground tabular-nums">
                        {new Date(ev.createdAt).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </section>
          {overview?.eventsMeta && (
            <Pagination
              page={overview.eventsMeta.page}
              limit={overview.eventsMeta.limit}
              total={overview.eventsMeta.total}
              totalPages={overview.eventsMeta.totalPages}
              onPageChange={(p) => pushNav({ eventsPage: p })}
            />
          )}
        </div>
      ) : tab === "abandoned" ? (
        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">
                Unconverted Carts ({abandonedMeta.total})
              </h2>
              <Button
                type="button"
                size="sm"
                disabled={runningAbandoned}
                onClick={() => void runAbandonedCheck()}
              >
                {runningAbandoned ? (
                  <Loader2 className="size-3.5 animate-spin" strokeWidth={2} />
                ) : (
                  <Play className="size-3.5" strokeWidth={1.9} />
                )}
                <span>Run Reminder Check</span>
              </Button>
            </div>

            {abandonedCarts.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground">
                No active unconverted carts right now.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Lead / Customer</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead className="text-right">Items</TableHead>
                    <TableHead className="text-right">Value</TableHead>
                    <TableHead>Reminder</TableHead>
                    <TableHead className="text-right">Updated</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {abandonedCarts.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-bold">
                        {c.customerName || "Guest Shopper"}
                      </TableCell>
                      <TableCell className="text-xs">
                        {c.contactPhone || c.contactEmail || "No contact"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {c.itemCount}
                      </TableCell>
                      <TableCell className="text-right font-bold tabular-nums">
                        {formatBdtPaisa(c.subtotalPaisa)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {c.abandonedNotifiedAt ? "SENT" : "PENDING"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground tabular-nums">
                        {new Date(c.updatedAt).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </section>
          <Pagination
            page={abandonedMeta.page}
            limit={abandonedMeta.limit}
            total={abandonedMeta.total}
            totalPages={abandonedMeta.totalPages}
            onPageChange={(p) => pushNav({ page: p })}
          />
        </div>
      ) : (
        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">
                Notification Dispatch Log ({notificationsMeta.total})
              </h2>
            </div>
            {notifications.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground">
                No notifications dispatched yet.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Channel</TableHead>
                    <TableHead>Template</TableHead>
                    <TableHead>Recipient</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Time</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {notifications.map((n) => (
                    <TableRow key={n.id}>
                      <TableCell className="font-bold uppercase text-xs">
                        {n.channel}
                      </TableCell>
                      <TableCell className="text-xs font-mono">
                        {n.template}
                      </TableCell>
                      <TableCell className="text-xs">{n.recipient}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="uppercase">
                          {n.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground tabular-nums">
                        {new Date(n.createdAt).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </section>
          <Pagination
            page={notificationsMeta.page}
            limit={notificationsMeta.limit}
            total={notificationsMeta.total}
            totalPages={notificationsMeta.totalPages}
            onPageChange={(p) => pushNav({ page: p })}
          />
        </div>
      )}
    </div>
  );
}

export default function MarketingPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-muted-foreground">
          Loading marketing...
        </div>
      }
    >
      <MarketingContent />
    </Suspense>
  );
}
