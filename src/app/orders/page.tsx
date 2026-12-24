"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  ClipboardList,
  Clock,
  Copy,
  FileText,
  Loader2,
  PackageCheck,
  Plus,
  Printer,
  Search,
  Tag,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { CourierAssignModal } from "@/components/admin/courier-assign-modal";
import {
  CourierManifestPrintSheet,
  PackingSlipPrintSheet,
  PickListPrintSheet,
  PrintPdfHelperNote,
  ThermalLabelPrintSheet,
  useDynamicPrint,
} from "@/components/admin/print-sheets";
import {
  OrderStatusPill,
  PaymentStatusPill,
  RiskScorePill,
} from "@/components/admin/status-badge";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AdminApiError, adminApiFetch } from "@/lib/api";
import {
  formatBdtPaisa,
  ORDER_SOURCES,
  ORDER_STATUSES,
  type AdminInventoryValuationDto,
  type AdminInventoryValuationItemDto,
  type AdminOrderDetailDto,
  type AdminOrderRiskDto,
  type AdminOrderRowDto,
  type AdminPickListResponseDto,
  type AdminSettingsPayload,
  type OrderSource,
  type PaginationMeta,
} from "@/lib/contracts";
import { formatVariantSizeColour, normalizeDeliveryZoneLabel } from "@/lib/pdf-fulfillment";

const MANIFEST_COURIERS = [
  { value: "all", label: "All Couriers" },
  { value: "steadfast", label: "Steadfast" },
  { value: "pathao", label: "Pathao" },
  { value: "redx", label: "RedX" },
  { value: "paperfly", label: "Paperfly" },
  { value: "sundarban", label: "Sundarban" },
  { value: "manual", label: "Manual Courier" },
] as const;

function todayDhakaYmd(): string {
  const d = new Date(Date.now() + 6 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

function OrdersContent() {
  const router = useRouter();
  const sp = useSearchParams();

  const statusParam = sp.get("status") || "all";
  const qParam = sp.get("q") || "";
  const dateParam = sp.get("date") || "";
  const needsReviewParam = sp.get("needsReview") === "true";
  const pageParam = Math.max(
    1,
    Number.parseInt(sp.get("page") || "1", 10) || 1,
  );

  const [searchInput, setSearchInput] = React.useState(qParam);
  const [orders, setOrders] = React.useState<AdminOrderRowDto[]>([]);
  const [riskMap, setRiskMap] = React.useState<
    Record<string, AdminOrderRiskDto>
  >({});
  const [settings, setSettings] = React.useState<AdminSettingsPayload | null>(
    null,
  );
  const [meta, setMeta] = React.useState<PaginationMeta>({
    page: 1,
    limit: 25,
    total: 0,
    totalPages: 0,
  });
  const [loadedQueryKey, setLoadedQueryKey] = React.useState<string | null>(
    null,
  );
  const [expiring, setExpiring] = React.useState(false);
  const [courierOrder, setCourierOrder] =
    React.useState<AdminOrderRowDto | null>(null);
  const [copiedTracking, setCopiedTracking] = React.useState<string | null>(
    null,
  );

  // Selection + Bulk Print & PDF state
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [invoiceLayout, setInvoiceLayout] = React.useState<
    "1-up" | "2-up" | "4-up"
  >("2-up");
  const [includeInternalNote, setIncludeInternalNote] = React.useState(true);
  const [batchLoading, setBatchLoading] = React.useState(false);
  const [printOrders, setPrintOrders] = React.useState<AdminOrderDetailDto[]>(
    [],
  );
  const [activeSheet, setActiveSheet] = React.useState<
    "labels" | "invoices" | "manifest" | "picklist"
  >("labels");
  const [manifestMeta, setManifestMeta] = React.useState<{
    manifestRef: string;
    courierLabel: string;
    generatedAtIso: string;
  } | null>(null);

  // Pick List Modal
  const [pickListOpen, setPickListOpen] = React.useState(false);
  const [pickListData, setPickListData] =
    React.useState<AdminPickListResponseDto | null>(null);
  const [pickListLoading, setPickListLoading] = React.useState(false);

  // Manual Order Modal
  const [manualOpen, setManualOpen] = React.useState(false);
  const [variantCatalog, setVariantCatalog] = React.useState<
    AdminInventoryValuationItemDto[]
  >([]);
  const [variantCatalogLoading, setVariantCatalogLoading] =
    React.useState(false);
  const [variantSearch, setVariantSearch] = React.useState("");
  const [manualItems, setManualItems] = React.useState<
    Array<{
      variant: AdminInventoryValuationItemDto;
      qty: number;
    }>
  >([]);
  const [manualName, setManualName] = React.useState("");
  const [manualPhone, setManualPhone] = React.useState("");
  const [manualAddress, setManualAddress] = React.useState("");
  const [manualCity, setManualCity] = React.useState<
    "Inside Dhaka" | "Outside Dhaka"
  >("Inside Dhaka");
  const [manualSource, setManualSource] = React.useState<OrderSource>("phone");
  const [manualPaymentMethod, setManualPaymentMethod] = React.useState<
    "cod" | "bkash_manual"
  >("cod");
  const [manualMarkPaid, setManualMarkPaid] = React.useState(false);
  const [manualDiscountTaka, setManualDiscountTaka] = React.useState("0");
  const [manualNote, setManualNote] = React.useState("");
  const [manualSubmitting, setManualSubmitting] = React.useState(false);

  // Courier Manifest Modal
  const [manifestModalOpen, setManifestModalOpen] = React.useState(false);
  const [manifestSource, setManifestSource] = React.useState<
    "selected" | "filter"
  >("filter");
  const [manifestCourier, setManifestCourier] = React.useState("steadfast");
  const [manifestDate, setManifestDate] = React.useState(todayDhakaYmd);
  const [manifestPreviewOrders, setManifestPreviewOrders] = React.useState<
    AdminOrderDetailDto[]
  >([]);
  const [manifestFetching, setManifestFetching] = React.useState(false);

  const { triggerPrint } = useDynamicPrint();

  const currentQueryKey = `${statusParam}|${qParam}|${dateParam}|${needsReviewParam}|${pageParam}`;
  const loading = loadedQueryKey !== currentQueryKey;

  React.useEffect(() => {
    adminApiFetch<AdminSettingsPayload>("/settings")
      .then((res) => setSettings(res))
      .catch(() => null);
  }, []);

  const handleCopyTracking = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedTracking(code);
      toast.success("Tracking ID copied");
      window.setTimeout(() => setCopiedTracking(null), 1800);
    } catch {
      toast.error("Could not copy tracking ID.");
    }
  };

  const loadRiskBatch = React.useCallback(async (items: AdminOrderRowDto[]) => {
    if (items.length === 0) {
      setRiskMap({});
      return;
    }
    try {
      const batch = await adminApiFetch<Record<string, AdminOrderRiskDto>>(
        "/ai/order-risk/batch",
        {
          method: "POST",
          body: JSON.stringify({ orderIds: items.map((o) => o.id) }),
        },
      );
      setRiskMap(batch ?? {});
    } catch {
      // Non-fatal
    }
  }, []);

  const queryOrders = React.useCallback(async () => {
    const qs = new URLSearchParams();
    if (statusParam !== "all") qs.set("status", statusParam);
    if (qParam) qs.set("q", qParam);
    if (dateParam) qs.set("date", dateParam);
    if (needsReviewParam) qs.set("needsReview", "true");
    qs.set("page", String(pageParam));
    qs.set("limit", "25");

    return adminApiFetch<{
      items: AdminOrderRowDto[];
      meta: PaginationMeta;
    }>(`/orders?${qs.toString()}`);
  }, [statusParam, qParam, dateParam, needsReviewParam, pageParam]);

  const fetchOrders = React.useCallback(async () => {
    try {
      const data = await queryOrders();
      const items = data.items ?? [];
      setOrders(items);
      setMeta(data.meta);
      setSelectedIds(new Set());
      void loadRiskBatch(items);
    } catch (err) {
      const msg =
        err instanceof AdminApiError ? err.message : "Could not load orders.";
      toast.error(msg);
    } finally {
      setLoadedQueryKey(currentQueryKey);
    }
  }, [queryOrders, loadRiskBatch, currentQueryKey]);

  React.useEffect(() => {
    let active = true;
    queryOrders()
      .then((data) => {
        if (!active) return;
        const items = data.items ?? [];
        setOrders(items);
        setMeta(data.meta);
        setSelectedIds(new Set());
        void loadRiskBatch(items);
      })
      .catch((err) => {
        if (active) {
          const msg =
            err instanceof AdminApiError
              ? err.message
              : "Could not load orders.";
          toast.error(msg);
        }
      })
      .finally(() => {
        if (active) setLoadedQueryKey(currentQueryKey);
      });
    return () => {
      active = false;
    };
  }, [queryOrders, loadRiskBatch, currentQueryKey]);

  const pushFilter = (patch: {
    status?: string;
    q?: string;
    date?: string;
    needsReview?: boolean;
    page?: number;
  }) => {
    const nextStatus = patch.status ?? statusParam;
    const nextQ = patch.q ?? qParam;
    const nextDate = patch.date ?? dateParam;
    const nextNeedsReview = patch.needsReview ?? needsReviewParam;
    const nextPage = patch.page ?? 1;

    const qs = new URLSearchParams();
    if (nextStatus && nextStatus !== "all") qs.set("status", nextStatus);
    if (nextQ.trim()) qs.set("q", nextQ.trim());
    if (nextDate) qs.set("date", nextDate);
    if (nextNeedsReview) qs.set("needsReview", "true");
    if (nextPage > 1) qs.set("page", String(nextPage));
    const str = qs.toString();
    router.push(str ? `/orders?${str}` : "/orders");
  };

  const handleExpirePending = async () => {
    setExpiring(true);
    try {
      const res = await adminApiFetch<{ expiredCount: number }>(
        "/orders/expire-pending",
        { method: "POST" },
      );
      toast.success(`Expired ${res.expiredCount ?? 0} unconfirmed order(s).`);
      void fetchOrders();
    } catch (err) {
      const msg =
        err instanceof AdminApiError
          ? err.message
          : "Could not expire pending orders.";
      toast.error(msg);
    } finally {
      setExpiring(false);
    }
  };

  const toggleSelect = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const toggleSelectAll = (checked: boolean) => {
    if (!checked) {
      setSelectedIds(new Set());
      return;
    }
    setSelectedIds(new Set(orders.map((o) => o.id)));
  };

  const fetchBatchDetails = async (orderIds: string[]) => {
    return adminApiFetch<AdminOrderDetailDto[]>("/orders/print-batch", {
      method: "POST",
      body: JSON.stringify({ orderIds }),
    });
  };

  const handleBulkAction = async (
    kind: "print-labels" | "print-invoices",
    idsOverride?: string[],
  ) => {
    const ids = idsOverride ?? Array.from(selectedIds);
    if (ids.length === 0) {
      toast.error("Select at least one order first.");
      return;
    }

    setBatchLoading(true);
    try {
      const details = await fetchBatchDetails(ids);
      if (details.length === 0) {
        toast.error("No order details returned for printing.");
        return;
      }

      if (kind === "print-labels") {
        setPrintOrders(details);
        setActiveSheet("labels");
        window.setTimeout(() => triggerPrint("thermal"), 60);
      } else {
        setPrintOrders(details);
        setActiveSheet("invoices");
        window.setTimeout(() => triggerPrint("a4"), 60);
      }
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Could not prepare batch print.",
      );
    } finally {
      setBatchLoading(false);
    }
  };

  const loadManifestPreview = React.useCallback(
    async (source: "selected" | "filter", courier: string, date: string) => {
      setManifestFetching(true);
      try {
        const payload =
          source === "selected" && selectedIds.size > 0
            ? { orderIds: Array.from(selectedIds) }
            : {
                courier: courier === "all" ? undefined : courier,
                date: date || undefined,
                limit: 100,
              };
        const list = await adminApiFetch<AdminOrderDetailDto[]>(
          "/orders/print-batch",
          {
            method: "POST",
            body: JSON.stringify(payload),
          },
        );
        setManifestPreviewOrders(list);
      } catch (err) {
        toast.error(
          err instanceof AdminApiError
            ? err.message
            : "Could not load manifest orders.",
        );
      } finally {
        setManifestFetching(false);
      }
    },
    [selectedIds],
  );

  const openManifestModal = (preferSelected: boolean) => {
    const src = preferSelected && selectedIds.size > 0 ? "selected" : "filter";
    setManifestSource(src);
    setManifestModalOpen(true);
    void loadManifestPreview(src, manifestCourier, manifestDate);
  };

  const buildManifestMeta = () => {
    const label =
      manifestSource === "selected"
        ? `Selected Orders (${manifestPreviewOrders.length})`
        : MANIFEST_COURIERS.find((c) => c.value === manifestCourier)?.label ||
          manifestCourier;
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    return {
      manifestRef: `MAN-${stamp}-${String(manifestPreviewOrders.length).padStart(2, "0")}`,
      courierLabel: label,
      generatedAtIso: new Date().toISOString(),
    };
  };

  const handlePrintManifest = () => {
    if (manifestPreviewOrders.length === 0) {
      toast.error("No parcels in manifest.");
      return;
    }
    const m = buildManifestMeta();
    setPrintOrders(manifestPreviewOrders);
    setManifestMeta(m);
    setActiveSheet("manifest");
    setManifestModalOpen(false);
    window.setTimeout(() => triggerPrint("a4-landscape"), 80);
  };

  const openPickList = async (useSelection: boolean) => {
    setPickListOpen(true);
    setPickListLoading(true);
    try {
      const payload =
        useSelection && selectedIds.size > 0
          ? { orderIds: Array.from(selectedIds) }
          : {
              status: statusParam !== "all" ? statusParam : undefined,
              date: dateParam || undefined,
              limit: 200,
            };
      const res = await adminApiFetch<AdminPickListResponseDto>(
        "/orders/pick-list",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
      );
      setPickListData(res);
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Could not load warehouse pick list.",
      );
    } finally {
      setPickListLoading(false);
    }
  };

  const handlePrintPickList = () => {
    if (!pickListData || pickListData.items.length === 0) return;
    setActiveSheet("picklist");
    setPickListOpen(false);
    window.setTimeout(() => triggerPrint("a4-landscape"), 80);
  };

  const openManualOrderModal = async () => {
    setManualOpen(true);
    if (variantCatalog.length > 0) return;
    setVariantCatalogLoading(true);
    try {
      const res = await adminApiFetch<AdminInventoryValuationDto>(
        "/reports/inventory-valuation?deadDays=30",
      );
      setVariantCatalog(res.items.filter((v) => v.currentStock > 0));
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Could not load product variants.",
      );
    } finally {
      setVariantCatalogLoading(false);
    }
  };

  const addVariantToManualOrder = (variant: AdminInventoryValuationItemDto) => {
    setManualItems((prev) => {
      const existing = prev.find((i) => i.variant.variantId === variant.variantId);
      if (existing) {
        if (existing.qty >= variant.currentStock) {
          toast.error(`Only ${variant.currentStock} pcs available for ${variant.sku}`);
          return prev;
        }
        return prev.map((i) =>
          i.variant.variantId === variant.variantId
            ? { ...i, qty: i.qty + 1 }
            : i,
        );
      }
      return [...prev, { variant, qty: 1 }];
    });
  };

  const manualSubtotalPaisa = manualItems.reduce(
    (sum, it) => sum + it.variant.unitSellingPricePaisa * it.qty,
    0,
  );
  const manualDeliveryPaisa =
    manualCity === "Inside Dhaka"
      ? (settings?.delivery_charges?.insideDhakaPaisa ?? 6000)
      : (settings?.delivery_charges?.outsideDhakaPaisa ?? 12000);
  const manualDiscountPaisa = Math.max(
    0,
    Math.min(
      manualSubtotalPaisa,
      Math.round((Number.parseFloat(manualDiscountTaka) || 0) * 100),
    ),
  );
  const manualEstimatedTotalPaisa = Math.max(
    0,
    manualSubtotalPaisa - manualDiscountPaisa + manualDeliveryPaisa,
  );

  const handleCreateManualOrder = async (
    e: React.FormEvent,
    openInvoicePdf: boolean,
  ) => {
    e.preventDefault();
    if (manualItems.length === 0) {
      toast.error("Add at least one SKU variant.");
      return;
    }
    if (manualName.trim().length < 2 || manualPhone.trim().length < 6) {
      toast.error("Enter valid customer name and phone number.");
      return;
    }
    setManualSubmitting(true);
    try {
      const created = await adminApiFetch<AdminOrderDetailDto>(
        "/orders/manual",
        {
          method: "POST",
          body: JSON.stringify({
            customerName: manualName.trim(),
            customerPhone: manualPhone.trim(),
            customerAddress: manualAddress.trim(),
            city: manualCity,
            orderSource: manualSource,
            paymentMethod: manualPaymentMethod,
            paymentStatus: manualMarkPaid ? "paid" : "unpaid",
            discountAmountPaisa: manualDiscountPaisa,
            status: "confirmed",
            note: manualNote.trim() || undefined,
            items: manualItems.map((it) => ({
              variantId: it.variant.variantId,
              qty: it.qty,
            })),
          }),
        },
      );
      toast.success(`Manual order ${created.orderNumber} created.`);
      setManualOpen(false);
      setManualItems([]);
      setManualName("");
      setManualPhone("");
      setManualAddress("");
      setManualDiscountTaka("0");
      setManualNote("");
      void fetchOrders();

      if (openInvoicePdf) {
        setPrintOrders([created]);
        setActiveSheet("invoices");
        window.setTimeout(() => triggerPrint("a4"), 100);
      }
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Could not create manual order.",
      );
    } finally {
      setManualSubmitting(false);
    }
  };

  const filteredVariantCatalog = React.useMemo(() => {
    const q = variantSearch.trim().toLowerCase();
    const list = q
      ? variantCatalog.filter(
          (v) =>
            v.sku.toLowerCase().includes(q) ||
            v.productName.toLowerCase().includes(q) ||
            v.size.toLowerCase().includes(q) ||
            v.colour.toLowerCase().includes(q),
        )
      : variantCatalog;
    return list.slice(0, 12);
  }, [variantCatalog, variantSearch]);

  const allOnPageSelected =
    orders.length > 0 && orders.every((o) => selectedIds.has(o.id));
  const manifestTotalCod = manifestPreviewOrders.reduce(
    (acc, o) => acc + Math.max(0, o.codAmount),
    0,
  );

  return (
    <>
      <div className="no-print space-y-5 pb-24">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              Fulfillment
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Orders ({meta.total})
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              onClick={() => void openManualOrderModal()}
            >
              <Plus className="size-4" strokeWidth={2} />
              <span>Manual Order</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => void openPickList(selectedIds.size > 0)}
            >
              <PackageCheck className="size-4" strokeWidth={1.9} />
              <span>Pick List (A4)</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => openManifestModal(selectedIds.size > 0)}
            >
              <ClipboardList className="size-4" strokeWidth={1.9} />
              <span>Courier Manifest</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              disabled={expiring}
              onClick={handleExpirePending}
            >
              {expiring ? (
                <Loader2 className="size-4 animate-spin" strokeWidth={2} />
              ) : (
                <Clock className="size-4" strokeWidth={1.9} />
              )}
              <span>Expire Unconfirmed Pending</span>
            </Button>
          </div>
        </div>

        {/* Filters Bar */}
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm md:grid-cols-12 md:items-center">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              pushFilter({ q: searchInput, page: 1 });
            }}
            className="flex gap-2 md:col-span-5"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-3 left-3 size-4 text-slate-400"
                strokeWidth={1.9}
              />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search HF-..., phone, or name"
                className="pl-9"
              />
            </div>
            <Button type="submit">Search</Button>
          </form>

          <div className="md:col-span-3">
            <Select
              value={statusParam}
              onValueChange={(val) =>
                pushFilter({ status: val || "all", page: 1 })
              }
            >
              <SelectTrigger className="w-full" aria-label="Filter by status">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                {ORDER_STATUSES.map((st) => (
                  <SelectItem key={st} value={st}>
                    {st.replace("_", " ").toUpperCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-2">
            <Input
              type="date"
              aria-label="Filter by date"
              value={dateParam}
              onChange={(e) => pushFilter({ date: e.target.value, page: 1 })}
            />
          </div>

          <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 md:col-span-2">
            <Checkbox
              checked={needsReviewParam}
              onCheckedChange={(checked) =>
                pushFilter({ needsReview: Boolean(checked), page: 1 })
              }
            />
            <span>Needs Review</span>
          </label>
        </div>

        {/* Results */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          {loading ? (
            <div className="flex items-center justify-center gap-2 p-8 text-sm text-slate-500">
              <Loader2
                className="size-4 animate-spin text-indigo-600"
                strokeWidth={2}
              />
              <span>Loading orders...</span>
            </div>
          ) : orders.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No orders match the current filters.
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">
                        <Checkbox
                          aria-label="Select all orders on page"
                          checked={allOnPageSelected}
                          onCheckedChange={(c) => toggleSelectAll(Boolean(c))}
                        />
                      </TableHead>
                      <TableHead>Order</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Payment</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Courier</TableHead>
                      <TableHead>Risk Score</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orders.map((order) => {
                      const tracking =
                        order.courierTrackingCode || order.trackingCode;
                      const courierLabel =
                        order.courierName ||
                        (order.courierProvider === "steadfast"
                          ? "Steadfast"
                          : order.courierProvider);
                      const isApi =
                        order.courierMode === "api" ||
                        order.courierProvider === "steadfast" ||
                        order.courierProvider === "steadfast_api";
                      const risk = riskMap[order.id];
                      const isSelected = selectedIds.has(order.id);

                      return (
                        <TableRow
                          key={order.id}
                          className={isSelected ? "bg-indigo-50/40" : undefined}
                        >
                          <TableCell>
                            <Checkbox
                              aria-label={`Select order ${order.orderNumber}`}
                              checked={isSelected}
                              onCheckedChange={(c) =>
                                toggleSelect(order.id, Boolean(c))
                              }
                            />
                          </TableCell>
                          <TableCell className="font-bold text-slate-900">
                            <Link
                              href={`/orders/${order.id}`}
                              className="hover:text-indigo-600 hover:underline"
                            >
                              {order.orderNumber}
                            </Link>
                            {order.orderSource && order.orderSource !== "website" && (
                              <div className="mt-1">
                                <Badge variant="secondary" className="text-[10px] uppercase">
                                  {order.orderSource}
                                </Badge>
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <p className="font-semibold text-slate-800">
                              {order.shippingSnapshot.recipientName}
                            </p>
                            <p className="text-xs text-slate-500 tabular-nums">
                              {order.phoneNormalized} ·{" "}
                              {normalizeDeliveryZoneLabel(
                                order.deliveryZone,
                                order.shippingSnapshot.district,
                              )}
                            </p>
                          </TableCell>
                          <TableCell className="space-y-1">
                            <p className="text-xs font-bold uppercase text-slate-700">
                              {order.paymentMethod === "bkash_manual"
                                ? "bKash"
                                : "COD"}
                            </p>
                            <PaymentStatusPill status={order.paymentStatus} />
                          </TableCell>
                          <TableCell>
                            <OrderStatusPill status={order.status} />
                          </TableCell>
                          <TableCell className="text-xs">
                            {courierLabel ? (
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-1">
                                  <Badge variant="outline">
                                    {courierLabel}
                                  </Badge>
                                  <Badge variant="secondary">
                                    {isApi ? "API" : "Manual"}
                                  </Badge>
                                </div>
                                {tracking && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleCopyTracking(tracking)
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-slate-500 tabular-nums hover:text-slate-900"
                                    title="Copy tracking ID"
                                  >
                                    <span>{tracking}</span>
                                    {copiedTracking === tracking ? (
                                      <Check
                                        className="size-3 text-emerald-600"
                                        strokeWidth={2}
                                      />
                                    ) : (
                                      <Copy
                                        className="size-3"
                                        strokeWidth={1.8}
                                      />
                                    )}
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400">Unassigned</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <RiskScorePill
                              score={risk?.score ?? order.riskScore}
                              level={risk?.level}
                              needsReview={order.needsReview}
                            />
                          </TableCell>
                          <TableCell className="text-xs text-slate-500 tabular-nums">
                            {new Date(order.createdAt).toLocaleDateString(
                              "en-GB",
                            )}
                          </TableCell>
                          <TableCell className="text-right font-bold text-slate-900 tabular-nums">
                            {formatBdtPaisa(order.grandTotal)}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                title="Print / Save Thermal Label PDF (4x6)"
                                disabled={batchLoading}
                                onClick={() =>
                                  void handleBulkAction("print-labels", [
                                    order.id,
                                  ])
                                }
                              >
                                <Printer className="size-3" strokeWidth={1.9} />
                                <span>4×6</span>
                              </Button>
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                disabled={
                                  order.status === "cancelled" ||
                                  order.status === "returned"
                                }
                                onClick={() => setCourierOrder(order)}
                              >
                                <Truck className="size-3" strokeWidth={1.9} />
                                <span>
                                  {courierLabel ? "Courier" : "Send"}
                                </span>
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile cards */}
              <div className="divide-y divide-slate-100 md:hidden">
                <div className="flex items-center justify-between bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700">
                  <label className="flex items-center gap-2">
                    <Checkbox
                      checked={allOnPageSelected}
                      onCheckedChange={(c) => toggleSelectAll(Boolean(c))}
                    />
                    <span>Select all ({orders.length})</span>
                  </label>
                  {selectedIds.size > 0 && (
                    <span className="font-bold text-indigo-600">
                      {selectedIds.size} selected
                    </span>
                  )}
                </div>

                {orders.map((order) => {
                  const tracking =
                    order.courierTrackingCode || order.trackingCode;
                  const courierLabel =
                    order.courierName ||
                    (order.courierProvider === "steadfast"
                      ? "Steadfast"
                      : order.courierProvider);
                  const isApi =
                    order.courierMode === "api" ||
                    order.courierProvider === "steadfast" ||
                    order.courierProvider === "steadfast_api";
                  const risk = riskMap[order.id];
                  const isSelected = selectedIds.has(order.id);

                  return (
                    <div key={order.id} className="space-y-2.5 p-4">
                      <div className="flex items-start gap-2.5">
                        <Checkbox
                          aria-label={`Select order ${order.orderNumber}`}
                          checked={isSelected}
                          onCheckedChange={(c) =>
                            toggleSelect(order.id, Boolean(c))
                          }
                          className="mt-1"
                        />
                        <Link
                          href={`/orders/${order.id}`}
                          className="block flex-1 space-y-1.5 hover:opacity-85"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-slate-900">
                              {order.orderNumber}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <RiskScorePill
                                score={risk?.score ?? order.riskScore}
                                level={risk?.level}
                                needsReview={order.needsReview}
                              />
                              <OrderStatusPill status={order.status} />
                            </div>
                          </div>
                          <p className="text-xs font-medium text-slate-700">
                            {order.shippingSnapshot.recipientName} ·{" "}
                            {order.phoneNormalized}
                          </p>
                          <div className="flex items-center justify-between text-xs text-slate-500">
                            <span>
                              {order.paymentMethod === "bkash_manual"
                                ? "bKash"
                                : "COD"}{" "}
                              ·{" "}
                              {new Date(order.createdAt).toLocaleDateString(
                                "en-GB",
                              )}
                            </span>
                            <strong className="text-sm text-slate-900 tabular-nums">
                              {formatBdtPaisa(order.grandTotal)}
                            </strong>
                          </div>
                        </Link>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          {courierLabel ? (
                            <>
                              <Badge variant="outline">{courierLabel}</Badge>
                              <Badge variant="secondary">
                                {isApi ? "API" : "Manual"}
                              </Badge>
                              {tracking && (
                                <span className="font-semibold text-slate-600 tabular-nums">
                                  {tracking}
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="text-slate-400">No courier</span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            disabled={batchLoading}
                            onClick={() =>
                              void handleBulkAction("print-labels", [order.id])
                            }
                          >
                            <Printer className="size-3" strokeWidth={1.9} />
                            <span>4×6</span>
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            disabled={
                              order.status === "cancelled" ||
                              order.status === "returned"
                            }
                            onClick={() => setCourierOrder(order)}
                          >
                            <Truck className="size-3" strokeWidth={1.9} />
                            <span>{courierLabel ? "Edit" : "Courier"}</span>
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Pagination */}
        <Pagination
          page={meta.page}
          limit={meta.limit}
          total={meta.total}
          totalPages={meta.totalPages}
          onPageChange={(targetPage) => pushFilter({ page: targetPage })}
        />

        {/* Floating Bulk Action Bar */}
        {selectedIds.size > 0 && (
          <div className="fixed inset-x-3 bottom-4 z-40 mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white/95 px-4 py-3 shadow-xl backdrop-blur-md">
            <div className="flex items-center gap-2">
              <Badge variant="default" className="tabular-nums">
                {selectedIds.size} selected
              </Badge>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="inline-flex size-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Clear selection"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={batchLoading}
                onClick={() => void handleBulkAction("print-labels")}
              >
                <Tag className="size-3.5" strokeWidth={1.9} />
                <span>Print / Save Labels (4×6)</span>
              </Button>

              <Select
                value={invoiceLayout}
                onValueChange={(v) =>
                  setInvoiceLayout((v as "1-up" | "2-up" | "4-up") || "2-up")
                }
              >
                <SelectTrigger className="h-9 w-28 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1-up">1 per A4</SelectItem>
                  <SelectItem value="2-up">2 per A4</SelectItem>
                  <SelectItem value="4-up">4 per A4</SelectItem>
                </SelectContent>
              </Select>

              <label className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer">
                <Checkbox
                  checked={!includeInternalNote}
                  onCheckedChange={(c) => setIncludeInternalNote(!c)}
                />
                <span>Hide internal risk note</span>
              </label>

              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={batchLoading}
                onClick={() => void handleBulkAction("print-invoices")}
              >
                <FileText className="size-3.5" strokeWidth={1.9} />
                <span>Print / Save Invoices</span>
              </Button>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void openPickList(true)}
              >
                <PackageCheck className="size-3.5" strokeWidth={1.9} />
                <span>Pick List (A4)</span>
              </Button>

              <Button
                type="button"
                size="sm"
                onClick={() => openManifestModal(true)}
              >
                <ClipboardList className="size-3.5" strokeWidth={1.9} />
                <span>Courier Manifest</span>
              </Button>
            </div>
            <PrintPdfHelperNote className="w-full" />
          </div>
        )}

        <CourierAssignModal
          order={courierOrder}
          open={Boolean(courierOrder)}
          onOpenChange={(open) => {
            if (!open) setCourierOrder(null);
          }}
          onSuccess={(updated) => {
            setOrders((prev) =>
              prev.map((row) => (row.id === updated.id ? updated : row)),
            );
          }}
        />

        {/* Courier Manifest Modal */}
        <Dialog open={manifestModalOpen} onOpenChange={setManifestModalOpen}>
          <DialogContent className="sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>Courier Handover Manifest (A4)</DialogTitle>
            </DialogHeader>

            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {selectedIds.size > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant={
                      manifestSource === "selected" ? "default" : "outline"
                    }
                    onClick={() => {
                      setManifestSource("selected");
                      void loadManifestPreview(
                        "selected",
                        manifestCourier,
                        manifestDate,
                      );
                    }}
                  >
                    Selected Orders ({selectedIds.size})
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant={manifestSource === "filter" ? "default" : "outline"}
                  onClick={() => {
                    setManifestSource("filter");
                    void loadManifestPreview(
                      "filter",
                      manifestCourier,
                      manifestDate,
                    );
                  }}
                >
                  Filter by Courier &amp; Date
                </Button>
              </div>

              {manifestSource === "filter" && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <Label>Courier</Label>
                    <Select
                      value={manifestCourier}
                      onValueChange={(v) => {
                        const next = v || "all";
                        setManifestCourier(next);
                        void loadManifestPreview("filter", next, manifestDate);
                      }}
                    >
                      <SelectTrigger className="mt-1.5 w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {MANIFEST_COURIERS.map((c) => (
                          <SelectItem key={c.value} value={c.value}>
                            {c.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="mf-date">Dispatch / Order Date</Label>
                    <Input
                      id="mf-date"
                      type="date"
                      value={manifestDate}
                      onChange={(e) => {
                        const nextDate = e.target.value;
                        setManifestDate(nextDate);
                        void loadManifestPreview(
                          "filter",
                          manifestCourier,
                          nextDate,
                        );
                      }}
                      className="mt-1.5"
                    />
                  </div>
                  <div className="flex items-end">
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      disabled={manifestFetching}
                      onClick={() =>
                        void loadManifestPreview(
                          "filter",
                          manifestCourier,
                          manifestDate,
                        )
                      }
                    >
                      Refresh List
                    </Button>
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                {manifestFetching ? (
                  <div className="flex items-center gap-2 text-slate-600">
                    <Loader2 className="size-4 animate-spin" />
                    <span>Loading manifest parcels...</span>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">
                      Total Parcels: {manifestPreviewOrders.length}
                    </span>
                    <span className="font-extrabold text-emerald-700 tabular-nums">
                      Total COD Receivable: {formatBdtPaisa(manifestTotalCod)}
                    </span>
                  </div>
                )}
              </div>

              {manifestPreviewOrders.length > 0 && (
                <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-600">
                      <tr>
                        <th className="p-2">SL</th>
                        <th className="p-2">Order</th>
                        <th className="p-2">Customer</th>
                        <th className="p-2">Courier</th>
                        <th className="p-2 text-right">COD</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {manifestPreviewOrders.map((o, idx) => (
                        <tr key={o.id}>
                          <td className="p-2 tabular-nums">{idx + 1}</td>
                          <td className="p-2 font-bold">{o.orderNumber}</td>
                          <td className="p-2">
                            {o.shippingSnapshot.recipientName} (
                            {o.phoneNormalized})
                          </td>
                          <td className="p-2">
                            {o.courierName || o.courierProvider || "-"}
                          </td>
                          <td className="p-2 text-right font-bold tabular-nums">
                            {o.codAmount > 0
                              ? formatBdtPaisa(o.codAmount)
                              : "PAID"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <PrintPdfHelperNote />
                <Button
                  type="button"
                  disabled={
                    manifestPreviewOrders.length === 0 || manifestFetching
                  }
                  onClick={handlePrintManifest}
                >
                  <Printer className="size-4" strokeWidth={1.9} />
                  <span>Print / Save Manifest PDF (A4)</span>
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {activeSheet === "labels" && (
        <ThermalLabelPrintSheet orders={printOrders} settings={settings} />
      )}
      {activeSheet === "invoices" && (
        <PackingSlipPrintSheet
          orders={printOrders}
          layout={printOrders.length === 1 ? "1-up" : invoiceLayout}
          settings={settings}
          includeInternalNote={includeInternalNote}
        />
      )}
      {activeSheet === "manifest" && (
        <CourierManifestPrintSheet
          orders={printOrders}
          meta={manifestMeta}
          settings={settings}
        />
      )}
      {activeSheet === "picklist" && (
        <PickListPrintSheet pickList={pickListData} settings={settings} />
      )}

      {/* Pick List Modal */}
      <Dialog open={pickListOpen} onOpenChange={setPickListOpen}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Warehouse SKU Pick List (A4)</DialogTitle>
          </DialogHeader>
          {pickListLoading ? (
            <div className="flex items-center justify-center py-10 text-sm text-slate-500">
              <Loader2 className="mr-2 size-4 animate-spin" />
              Grouping SKUs across orders...
            </div>
          ) : !pickListData || pickListData.items.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              No active items found to pick for this selection.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
                <span>Ref: {pickListData.referenceId}</span>
                <span>
                  {pickListData.totalOrders} orders ·{" "}
                  {pickListData.totalPieces} total pieces ·{" "}
                  {pickListData.items.length} unique SKUs
                </span>
              </div>
              <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-slate-500">
                    <tr>
                      <th className="p-2">SKU</th>
                      <th className="p-2">Product</th>
                      <th className="p-2">Variant</th>
                      <th className="p-2 text-right">Qty</th>
                      <th className="p-2 text-right">Stock</th>
                      <th className="p-2">Orders</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pickListData.items.map((item) => (
                      <tr key={item.sku}>
                        <td className="p-2 font-mono font-bold">{item.sku}</td>
                        <td className="p-2">{item.productName}</td>
                        <td className="p-2">
                          {formatVariantSizeColour(item.size, item.colour)}
                        </td>
                        <td className="p-2 text-right font-extrabold text-indigo-700">
                          {item.totalQty}
                        </td>
                        <td className="p-2 text-right">{item.currentStock}</td>
                        <td className="p-2 text-[11px] text-slate-500">
                          {item.orderNumbers.join(", ")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <PrintPdfHelperNote />
                <Button
                  type="button"
                  onClick={handlePrintPickList}
                >
                  <Printer className="size-4" strokeWidth={1.9} />
                  <span>Print / Save Pick List PDF (A4)</span>
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Manual Order Modal */}
      <Dialog open={manualOpen} onOpenChange={setManualOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Create Manual / Phone Order</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => void handleCreateManualOrder(e, true)}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label>Customer Name *</Label>
                <Input
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder="Full name"
                  required
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Phone Number *</Label>
                <Input
                  value={manualPhone}
                  onChange={(e) => setManualPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  required
                  className="mt-1"
                />
              </div>
              <div className="sm:col-span-2">
                <Label>Full Delivery Address *</Label>
                <Input
                  value={manualAddress}
                  onChange={(e) => setManualAddress(e.target.value)}
                  placeholder="House, road, area..."
                  required
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Delivery Area / City</Label>
                <Select
                  value={manualCity}
                  onValueChange={(v) =>
                    setManualCity(
                      (v as "Inside Dhaka" | "Outside Dhaka") || "Inside Dhaka",
                    )
                  }
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Inside Dhaka">
                      Inside Dhaka (
                      {formatBdtPaisa(
                        settings?.delivery_charges?.insideDhakaPaisa ?? 6000,
                      )}
                      )
                    </SelectItem>
                    <SelectItem value="Outside Dhaka">
                      Outside Dhaka (
                      {formatBdtPaisa(
                        settings?.delivery_charges?.outsideDhakaPaisa ?? 12000,
                      )}
                      )
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Order Source</Label>
                <Select
                  value={manualSource}
                  onValueChange={(v) => setManualSource(v as OrderSource)}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ORDER_SOURCES.filter((s) => s !== "website").map((src) => (
                      <SelectItem key={src} value={src}>
                        {src.toUpperCase()}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Product / Variant Search */}
            <div className="space-y-2 rounded-xl border border-slate-200 p-3">
              <div className="flex items-center justify-between gap-2">
                <Label>Search &amp; Add SKUs (Live Stock)</Label>
                <Input
                  value={variantSearch}
                  onChange={(e) => setVariantSearch(e.target.value)}
                  placeholder="Search SKU or product name..."
                  className="h-8 max-w-xs text-xs"
                />
              </div>
              {variantCatalogLoading ? (
                <p className="py-3 text-xs text-slate-500">
                  Loading active SKUs...
                </p>
              ) : (
                <div className="grid max-h-40 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
                  {filteredVariantCatalog.map((v) => (
                    <button
                      key={v.variantId}
                      type="button"
                      onClick={() => addVariantToManualOrder(v)}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left text-xs hover:border-indigo-500 hover:bg-indigo-50/40"
                    >
                      <div className="min-w-0 pr-2">
                        <p className="truncate font-semibold text-slate-900">
                          {v.productName} ({formatVariantSizeColour(v.size, v.colour)})
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {v.sku} · Stock: {v.currentStock}
                        </p>
                      </div>
                      <span className="shrink-0 font-bold text-slate-900">
                        {formatBdtPaisa(v.unitSellingPricePaisa)}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {manualItems.length > 0 && (
                <div className="mt-2 space-y-1.5 border-t border-slate-200 pt-2">
                  {manualItems.map((it) => (
                    <div
                      key={it.variant.variantId}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-medium text-slate-800">
                        {it.variant.productName} ({it.variant.size}) ·{" "}
                        {it.variant.sku}
                      </span>
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          min={1}
                          max={it.variant.currentStock}
                          value={it.qty}
                          onChange={(e) => {
                            const nextQty = Math.max(
                              1,
                              Math.min(
                                it.variant.currentStock,
                                Number.parseInt(e.target.value, 10) || 1,
                              ),
                            );
                            setManualItems((prev) =>
                              prev.map((row) =>
                                row.variant.variantId === it.variant.variantId
                                  ? { ...row, qty: nextQty }
                                  : row,
                              ),
                            );
                          }}
                          className="h-7 w-16 text-center text-xs"
                        />
                        <span className="w-20 text-right font-bold tabular-nums">
                          {formatBdtPaisa(
                            it.variant.unitSellingPricePaisa * it.qty,
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setManualItems((prev) =>
                              prev.filter(
                                (row) =>
                                  row.variant.variantId !== it.variant.variantId,
                              ),
                            )
                          }
                          className="text-rose-600 hover:text-rose-800"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <Label>Payment Method</Label>
                <Select
                  value={manualPaymentMethod}
                  onValueChange={(v) =>
                    setManualPaymentMethod(
                      v === "bkash_manual" ? "bkash_manual" : "cod",
                    )
                  }
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cod">Cash on Delivery</SelectItem>
                    <SelectItem value="bkash_manual">bKash Manual</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Discount (Tk.)</Label>
                <Input
                  type="number"
                  min={0}
                  value={manualDiscountTaka}
                  onChange={(e) => setManualDiscountTaka(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <Checkbox
                    checked={manualMarkPaid}
                    onCheckedChange={(c) => setManualMarkPaid(Boolean(c))}
                  />
                  <span>Mark Paid</span>
                </label>
              </div>
              <div className="sm:col-span-3">
                <Label>Admin Note (Optional)</Label>
                <Input
                  value={manualNote}
                  onChange={(e) => setManualNote(e.target.value)}
                  placeholder="Call verification or courier instruction..."
                  className="mt-1"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 text-xs">
              <div className="space-y-0.5">
                <p>
                  Subtotal: <strong>{formatBdtPaisa(manualSubtotalPaisa)}</strong> · Delivery:{" "}
                  <strong>{formatBdtPaisa(manualDeliveryPaisa)}</strong> · Discount:{" "}
                  <strong>{formatBdtPaisa(manualDiscountPaisa)}</strong>
                </p>
                <p className="text-sm font-black text-slate-900">
                  Estimated Total: {formatBdtPaisa(manualEstimatedTotalPaisa)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={manualSubmitting}
                  onClick={(e) => void handleCreateManualOrder(e, false)}
                >
                  Create Order
                </Button>
                <Button type="submit" disabled={manualSubmitting}>
                  {manualSubmitting && (
                    <Loader2 className="size-4 animate-spin" />
                  )}
                  <span>Create Order &amp; Print / Save Invoice PDF</span>
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function AdminOrdersPage() {
  return (
    <React.Suspense
      fallback={
        <div className="p-6 text-sm text-slate-500">Loading orders...</div>
      }
    >
      <OrdersContent />
    </React.Suspense>
  );
}
