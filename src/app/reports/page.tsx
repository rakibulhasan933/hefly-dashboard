"use client";

import * as React from "react";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Boxes,
  Calculator,
  Download,
  FileSpreadsheet,
  Loader2,
  PackagePlus,
  Printer,
  Receipt,
  Sparkles,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import {
  AiDigestPrintSheet,
  CodReconciliationPrintSheet,
  InventoryValuationPrintSheet,
  MonthlyReportPrintSheet,
  PrintPdfHelperNote,
  PurchaseOrderPrintSheet,
  RefundVoucherPrintSheet,
  useDynamicPrint,
} from "@/components/admin/print-sheets";
import {
  DateMonthPicker,
  rangeToDates,
} from "@/components/admin/date-month-picker";
import {
  ClearanceCopyModal,
  InventoryAiStrategyPanel,
  MonthlyAiTakeawaysPanel,
  PoGuardBanner,
  ReportAskAiBar,
} from "@/components/admin/reports-ai-panels";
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
import { Textarea } from "@/components/ui/textarea";
import { AdminApiError, adminApiFetch } from "@/lib/api";
import {
  formatBdtPaisa,
  PURCHASE_ORDER_STATUSES,
  type AdminAiDigestDto,
  type AdminAiInventoryBriefDto,
  type AdminAiMonthlyAnalysisDto,
  type AdminAiPoGuardDto,
  type AdminAiReportAskDto,
  type AdminCourierReconciliationDto,
  type AdminInventoryValuationDto,
  type AdminMonthlyReportDto,
  type AdminProductsReportDto,
  type AdminPurchaseOrderDto,
  type AdminRefundVoucherDto,
  type AdminSalesReportDto,
  type AdminSettingsPayload,
  type AnalyticsRange,
  type PaginationMeta,
  type PurchaseOrderStatus,
} from "@/lib/contracts";
import {
  formatLastSaleLabel,
  formatVariantSizeColour,
  type CodReconciliationPdfRow,
} from "@/lib/pdf-fulfillment";
import { cn } from "@/lib/utils";

function defaultRange() {
  const to = new Date();
  const from = new Date(to.getTime() - 29 * 86400000);
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  return { from: fmt(from), to: fmt(to) };
}

function defaultMonth(): string {
  const dhakaNow = new Date(Date.now() + 6 * 60 * 60 * 1000);
  return dhakaNow.toISOString().slice(0, 7);
}

type ReportTab =
  | "summary"
  | "reconciliation"
  | "purchase-orders"
  | "valuation"
  | "vouchers"
  | "ai-digest";

function ReportsPageContent() {
  const searchParams = useSearchParams();
  const initialMonthParam = searchParams.get("month");
  const initialFromParam = searchParams.get("from");
  const initialToParam = searchParams.get("to");
  const initial = defaultRange();
  const [pickerRange, setPickerRange] = useState<AnalyticsRange>(
    initialFromParam && initialToParam
      ? "custom"
      : initialMonthParam && /^\d{4}-\d{2}$/.test(initialMonthParam)
        ? "month"
        : "30d",
  );
  const [from, setFrom] = useState(initialFromParam || initial.from);
  const [to, setTo] = useState(initialToParam || initial.to);
  const [month, setMonth] = useState(
    initialMonthParam && /^\d{4}-\d{2}$/.test(initialMonthParam)
      ? initialMonthParam
      : defaultMonth(),
  );
  const [pickerYear, setPickerYear] = useState<number>(
    Number.parseInt(
      (initialMonthParam || defaultMonth()).slice(0, 4),
      10,
    ) || 2026,
  );
  const [activeTab, setActiveTab] = useState<ReportTab>("summary");

  const [sales, setSales] = useState<AdminSalesReportDto | null>(null);
  const [products, setProducts] = useState<AdminProductsReportDto | null>(null);
  const [monthly, setMonthly] = useState<AdminMonthlyReportDto | null>(null);
  const [settings, setSettings] = useState<AdminSettingsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [monthlyPrintSection, setMonthlyPrintSection] = useState<
    "full" | "restock"
  >("full");
  const [printKind, setPrintKind] = useState<
    | "monthly"
    | "reconciliation"
    | "po"
    | "valuation"
    | "voucher"
    | "ai-digest"
  >("monthly");

  // COD Reconciliation state
  const [reconCourier, setReconCourier] = useState("All");
  const [reconData, setReconData] =
    useState<AdminCourierReconciliationDto | null>(null);
  const [reconLoading, setReconLoading] = useState(false);
  const [reconEdits, setReconEdits] = useState<
    Record<
      string,
      { deliveryChargeTaka: string; codFeePct: string; actualPayoutTaka: string }
    >
  >({});

  // Purchase Orders state
  const [purchaseOrders, setPurchaseOrders] = useState<AdminPurchaseOrderDto[]>(
    [],
  );
  const [poLoading, setPoLoading] = useState(false);
  const [poModalOpen, setPoModalOpen] = useState(false);
  const [selectedRestockIds, setSelectedRestockIds] = useState<Set<string>>(
    new Set(),
  );
  const [poSupplierName, setPoSupplierName] = useState("");
  const [poSupplierPhone, setPoSupplierPhone] = useState("");
  const [poSupplierAddress, setPoSupplierAddress] = useState("");
  const [poExpectedDate, setPoExpectedDate] = useState("");
  const [poShippingTaka, setPoShippingTaka] = useState("0");
  const [poTerms, setPoTerms] = useState("50% advance, balance on delivery");
  const [poNote, setPoNote] = useState("");
  const [poItemsDraft, setPoItemsDraft] = useState<
    Array<{
      variantId?: string | null;
      sku: string;
      productName: string;
      variantLabel: string;
      size: string;
      qty: number;
      unitCostTaka: number;
    }>
  >([]);
  const [poSaving, setPoSaving] = useState(false);
  const [activePoPrint, setActivePoPrint] =
    useState<AdminPurchaseOrderDto | null>(null);

  // Inventory Valuation & Dead Stock state
  const [deadDays, setDeadDays] = useState<30 | 60 | 90>(30);
  const [valuationData, setValuationData] =
    useState<AdminInventoryValuationDto | null>(null);
  const [valuationLoading, setValuationLoading] = useState(false);

  // Refund Vouchers log state
  const [vouchers, setVouchers] = useState<AdminRefundVoucherDto[]>([]);
  const [vouchersLoading, setVouchersLoading] = useState(false);
  const [voucherQuery, setVoucherQuery] = useState("");
  const [activeVoucherPrint, setActiveVoucherPrint] =
    useState<AdminRefundVoucherDto | null>(null);

  // AI Executive Digest state
  const [digestData, setDigestData] = useState<AdminAiDigestDto | null>(null);
  const [digestLoading, setDigestLoading] = useState(false);

  // Part 4 AI Report Enhancements state
  const [invBrief, setInvBrief] = useState<AdminAiInventoryBriefDto | null>(
    null,
  );
  const [invBriefLoading, setInvBriefLoading] = useState(false);
  const [invBriefLang, setInvBriefLang] = useState<"en" | "bn">("en");
  const [includeInvBriefInPrint, setIncludeInvBriefInPrint] = useState(true);
  const [clearanceOpen, setClearanceOpen] = useState(false);
  const [invAskAnswer, setInvAskAnswer] = useState<AdminAiReportAskDto | null>(
    null,
  );
  const [includeInvAskInPrint, setIncludeInvAskInPrint] = useState(false);

  const [monthlyAi, setMonthlyAi] = useState<AdminAiMonthlyAnalysisDto | null>(
    null,
  );
  const [monthlyAiLoading, setMonthlyAiLoading] = useState(false);
  const [monthlyAiLang, setMonthlyAiLang] = useState<"en" | "bn">("en");
  const [includeMonthlyAiInPrint, setIncludeMonthlyAiInPrint] = useState(true);
  const [monthlyAskAnswer, setMonthlyAskAnswer] =
    useState<AdminAiReportAskDto | null>(null);
  const [includeMonthlyAskInPrint, setIncludeMonthlyAskInPrint] =
    useState(false);

  const [poGuard, setPoGuard] = useState<AdminAiPoGuardDto | null>(null);
  const [poGuardLoading, setPoGuardLoading] = useState(false);

  const { triggerPrint } = useDynamicPrint();

  const fetchReports = useCallback(async () => {
    const qs = `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    const [salesRes, prodRes, monthlyRes, settingsRes] = await Promise.all([
      adminApiFetch<AdminSalesReportDto>(`/reports/sales?${qs}`),
      adminApiFetch<AdminProductsReportDto>(`/reports/products?${qs}`),
      adminApiFetch<AdminMonthlyReportDto>(
        `/reports/monthly-summary?month=${encodeURIComponent(month)}`,
      ),
      adminApiFetch<AdminSettingsPayload>("/settings").catch(() => null),
    ]);
    return { salesRes, prodRes, monthlyRes, settingsRes };
  }, [from, to, month]);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const { salesRes, prodRes, monthlyRes, settingsRes } =
        await fetchReports();
      setSales(salesRes);
      setProducts(prodRes);
      setMonthly(monthlyRes);
      if (settingsRes) setSettings(settingsRes);
    } catch (err) {
      toast.error(
        err instanceof AdminApiError ? err.message : "Failed to load reports.",
      );
    } finally {
      setLoading(false);
    }
  }, [fetchReports]);

  const loadMonthlyAi = useCallback(
    async (targetMonth: string, lang: "en" | "bn", refresh = false) => {
      setMonthlyAiLoading(true);
      try {
        const res = await adminApiFetch<AdminAiMonthlyAnalysisDto>(
          `/reports/ai-monthly-analysis${refresh ? "?refresh=1" : ""}`,
          {
            method: "POST",
            body: JSON.stringify({
              month: targetMonth,
              language: lang,
              refresh,
            }),
          },
        );
        setMonthlyAi(res);
      } catch {
        // Non-fatal
      } finally {
        setMonthlyAiLoading(false);
      }
    },
    [],
  );

  const loadInventoryBrief = useCallback(
    async (daysVal: 30 | 60 | 90, lang: "en" | "bn", refresh = false) => {
      setInvBriefLoading(true);
      try {
        const res = await adminApiFetch<AdminAiInventoryBriefDto>(
          `/reports/ai-inventory-brief${refresh ? "?refresh=1" : ""}`,
          {
            method: "POST",
            body: JSON.stringify({
              deadDays: daysVal,
              language: lang,
              refresh,
            }),
          },
        );
        setInvBrief(res);
      } catch {
        // Non-fatal
      } finally {
        setInvBriefLoading(false);
      }
    },
    [],
  );

  const runPoGuard = useCallback(
    async (
      draftItems: Array<{
        variantId?: string | null;
        sku: string;
        productName: string;
        variantLabel: string;
        qty: number;
      }>,
    ) => {
      if (draftItems.length === 0) {
        setPoGuard(null);
        return;
      }
      setPoGuardLoading(true);
      try {
        const res = await adminApiFetch<AdminAiPoGuardDto>(
          "/reports/ai-po-guard",
          {
            method: "POST",
            body: JSON.stringify({ items: draftItems }),
          },
        );
        setPoGuard(res);
      } catch {
        setPoGuard(null);
      } finally {
        setPoGuardLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    let active = true;
    fetchReports()
      .then(({ salesRes, prodRes, monthlyRes, settingsRes }) => {
        if (active) {
          setSales(salesRes);
          setProducts(prodRes);
          setMonthly(monthlyRes);
          if (settingsRes) setSettings(settingsRes);
          void loadMonthlyAi(month, monthlyAiLang);
        }
      })
      .catch((err) => {
        if (active) {
          toast.error(
            err instanceof AdminApiError
              ? err.message
              : "Failed to load reports.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchReports, loadMonthlyAi, month, monthlyAiLang]);

  async function downloadCsv(kind: "sales" | "products") {
    setDownloading(kind);
    try {
      const qs = `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&format=csv`;
      const res = await fetch(`/api/admin/reports/${kind}?${qs}`, {
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error(`Export failed (${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `hefly-${kind}-${from}-to-${to}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${kind} CSV.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to export CSV.");
    } finally {
      setDownloading(null);
    }
  }

  const handleMonthChange = (ym: string) => {
    setPickerRange("month");
    setMonth(ym);
    const yr = Number.parseInt(ym.slice(0, 4), 10);
    if (!Number.isNaN(yr)) setPickerYear(yr);
    if (/^\d{4}-\d{2}$/.test(ym)) {
      const [y, m] = ym.split("-").map(Number);
      if (y && m) {
        const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
        setFrom(`${ym}-01`);
        setTo(`${ym}-${String(lastDay).padStart(2, "0")}`);
      }
    }
  };

  const handlePickerPreset = (nextRange: AnalyticsRange) => {
    setPickerRange(nextRange);
    const d = rangeToDates(nextRange, month, pickerYear, from, to);
    setFrom(d.from);
    setTo(d.to);
    if (/^\d{4}-\d{2}/.test(d.from)) {
      setMonth(d.from.slice(0, 7));
    }
  };

  const handlePickerYear = (nextYear: number) => {
    setPickerYear(nextYear);
    setPickerRange("year");
    setFrom(`${nextYear}-01-01`);
    setTo(`${nextYear}-12-31`);
  };

  const handlePickerCustomRange = (nextFrom: string, nextTo: string) => {
    setPickerRange("custom");
    setFrom(nextFrom);
    setTo(nextTo);
    if (/^\d{4}-\d{2}/.test(nextFrom)) {
      setMonth(nextFrom.slice(0, 7));
      const yr = Number.parseInt(nextFrom.slice(0, 4), 10);
      if (!Number.isNaN(yr)) setPickerYear(yr);
    }
  };

  const loadReconciliation = useCallback(
    async (courierOverride?: string) => {
      setReconLoading(true);
      try {
        const qs = new URLSearchParams({
          courier: courierOverride ?? reconCourier,
          from,
          to,
        });
        const res = await adminApiFetch<AdminCourierReconciliationDto>(
          `/reports/courier-reconciliation?${qs.toString()}`,
        );
        setReconData(res);
      } catch (err) {
        toast.error(
          err instanceof AdminApiError
            ? err.message
            : "Could not load COD reconciliation.",
        );
      } finally {
        setReconLoading(false);
      }
    },
    [reconCourier, from, to],
  );

  const loadPurchaseOrders = useCallback(async () => {
    setPoLoading(true);
    try {
      const list = await adminApiFetch<AdminPurchaseOrderDto[]>(
        "/purchase-orders",
      );
      setPurchaseOrders(list ?? []);
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Could not load purchase orders.",
      );
    } finally {
      setPoLoading(false);
    }
  }, []);

  const loadValuation = useCallback(async (daysVal: 30 | 60 | 90) => {
    setValuationLoading(true);
    try {
      const res = await adminApiFetch<AdminInventoryValuationDto>(
        `/reports/inventory-valuation?deadDays=${daysVal}`,
      );
      setValuationData(res);
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Could not load inventory valuation.",
      );
    } finally {
      setValuationLoading(false);
    }
  }, []);

  const loadVouchers = useCallback(async (qStr: string) => {
    setVouchersLoading(true);
    try {
      const qs = qStr ? `?q=${encodeURIComponent(qStr)}` : "";
      const res = await adminApiFetch<{
        items: AdminRefundVoucherDto[];
        meta: PaginationMeta;
      }>(`/refund-vouchers${qs}`);
      setVouchers(res.items ?? []);
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Could not load refund vouchers.",
      );
    } finally {
      setVouchersLoading(false);
    }
  }, []);

  const loadAiDigest = useCallback(async () => {
    setDigestLoading(true);
    try {
      const res = await adminApiFetch<AdminAiDigestDto>(
        `/reports/ai-digest?range=month&month=${encodeURIComponent(month)}`,
      );
      setDigestData(res);
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Could not load AI Executive Digest.",
      );
    } finally {
      setDigestLoading(false);
    }
  }, [month]);

  const handleSelectTab = (tab: ReportTab) => {
    setActiveTab(tab);
    if (tab === "summary") setPrintKind("monthly");
    if (tab === "reconciliation") {
      setPrintKind("reconciliation");
      void loadReconciliation();
    }
    if (tab === "purchase-orders") {
      setPrintKind("po");
      void loadPurchaseOrders();
    }
    if (tab === "valuation") {
      setPrintKind("valuation");
      void loadValuation(deadDays);
      void loadInventoryBrief(deadDays, invBriefLang);
    }
    if (tab === "vouchers") {
      setPrintKind("voucher");
      void loadVouchers(voucherQuery);
    }
    if (tab === "ai-digest") {
      setPrintKind("ai-digest");
      void loadAiDigest();
    }
  };

  const reconComputedRows: CodReconciliationPdfRow[] = React.useMemo(() => {
    if (!reconData) return [];
    return reconData.rows.map((r) => {
      const ed = reconEdits[r.orderId];
      const deliveryChargeTaka =
        Number.parseFloat(
          ed?.deliveryChargeTaka ??
            (r.deliveryZone === "inside_dhaka" ? "60" : "120"),
        ) || 0;
      const codFeePct = Number.parseFloat(ed?.codFeePct ?? "1") || 0;
      const feeTotalPaisa =
        Math.round(deliveryChargeTaka * 100) +
        Math.round((r.codAmountPaisa * codFeePct) / 100);
      const netPayablePaisa = Math.max(0, r.codAmountPaisa - feeTotalPaisa);
      const actualStr = ed?.actualPayoutTaka ?? "";
      const actualPayoutPaisa =
        actualStr.trim() !== ""
          ? Math.round((Number.parseFloat(actualStr) || 0) * 100)
          : null;
      const variancePaisa =
        actualPayoutPaisa !== null ? actualPayoutPaisa - netPayablePaisa : 0;
      return {
        orderNumber: r.orderNumber,
        trackingCode: r.trackingCode,
        customerName: r.customerName,
        city: r.city,
        codAmountPaisa: r.codAmountPaisa,
        deliveryChargeTaka,
        codFeePct,
        netPayablePaisa,
        actualPayoutPaisa,
        variancePaisa,
        orderStatus: r.orderStatus,
      };
    });
  }, [reconData, reconEdits]);

  const openCreatePoFromRestock = () => {
    if (!monthly) return;
    const chosen =
      selectedRestockIds.size > 0
        ? monthly.restockList.filter((i) => selectedRestockIds.has(i.variantId))
        : monthly.restockList.slice(0, 8);
    const draft = chosen.map((i) => ({
      variantId: i.variantId,
      sku: i.sku,
      productName: i.productName,
      variantLabel: formatVariantSizeColour(i.size, i.colour),
      size: i.size,
      qty: Math.max(1, i.recommendedReorderQty),
      unitCostTaka: 450,
    }));
    setPoItemsDraft(draft);
    setPoModalOpen(true);
    void runPoGuard(draft);
  };

  const handleSavePurchaseOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (poItemsDraft.length === 0) {
      toast.error("Add at least one line item.");
      return;
    }
    setPoSaving(true);
    try {
      const created = await adminApiFetch<AdminPurchaseOrderDto>(
        "/purchase-orders",
        {
          method: "POST",
          body: JSON.stringify({
            supplierName: poSupplierName.trim(),
            supplierPhone: poSupplierPhone.trim() || null,
            supplierAddress: poSupplierAddress.trim() || null,
            expectedDate: poExpectedDate || null,
            shippingCost: Math.max(
              0,
              Math.round((Number.parseFloat(poShippingTaka) || 0) * 100),
            ),
            terms: poTerms.trim() || null,
            note: poNote.trim() || null,
            status: "sent",
            items: poItemsDraft.map((it) => ({
              variantId: it.variantId ?? null,
              sku: it.sku,
              productName: it.productName,
              variantLabel: it.variantLabel,
              size: it.size,
              qty: it.qty,
              unitCost: Math.max(0, Math.round(it.unitCostTaka * 100)),
            })),
          }),
        },
      );
      setPurchaseOrders((prev) => [created, ...prev]);
      setPoModalOpen(false);
      setActiveTab("purchase-orders");
      toast.success(`Purchase Order ${created.poNumber} saved.`);
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Could not save purchase order.",
      );
    } finally {
      setPoSaving(false);
    }
  };

  const handleUpdatePoStatus = async (
    id: string,
    status: PurchaseOrderStatus,
  ) => {
    try {
      const updated = await adminApiFetch<AdminPurchaseOrderDto>(
        `/purchase-orders/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        },
      );
      setPurchaseOrders((prev) => prev.map((p) => (p.id === id ? updated : p)));
      toast.success(`PO updated to ${status}`);
    } catch (err) {
      toast.error(
        err instanceof AdminApiError ? err.message : "Could not update PO.",
      );
    }
  };

  return (
    <>
      <div className="no-print space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              Exports &amp; Statements
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Sales, Courier &amp; Restock Reports
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Monthly PDF packs, courier reconciliation, restock runway, and CSV
              exports
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <DateMonthPicker
              range={pickerRange}
              month={month}
              year={pickerYear}
              customFrom={from}
              customTo={to}
              onSelectPreset={handlePickerPreset}
              onSelectMonth={handleMonthChange}
              onSelectYear={handlePickerYear}
              onSelectCustomRange={handlePickerCustomRange}
            />
            <Button
              type="button"
              disabled={loading}
              onClick={() => void loadReports()}
            >
              Apply
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200/80 bg-white py-12 text-xs text-slate-500 shadow-sm">
            <Loader2
              className="size-4 animate-spin text-indigo-600"
              strokeWidth={2}
            />
            <span>Generating reports...</span>
          </div>
        ) : (
          <>
            {/* Navigation Tabs */}
            <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200/80 bg-white p-2 shadow-sm">
              {[
                { id: "summary", label: "Monthly & Sales Pack", icon: FileSpreadsheet },
                { id: "reconciliation", label: "COD Reconciliation", icon: Calculator },
                { id: "purchase-orders", label: "Supplier POs", icon: PackagePlus },
                { id: "valuation", label: "Inventory Valuation", icon: Boxes },
                { id: "vouchers", label: "Refund Vouchers", icon: Receipt },
                { id: "ai-digest", label: "AI Executive Digest", icon: Sparkles },
              ].map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectTab(t.id as ReportTab)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors",
                      active
                        ? "bg-indigo-600 text-white shadow-xs"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                    )}
                  >
                    <Icon className="size-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {activeTab === "reconciliation" && (
              <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Courier COD Reconciliation ({from} to {to})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Verify courier COD payouts, delivery charges, and cashout variance
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Select
                      value={reconCourier}
                      onValueChange={(v) => {
                        const next = v || "All";
                        setReconCourier(next);
                        void loadReconciliation(next);
                      }}
                    >
                      <SelectTrigger className="w-40">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[
                          "All",
                          "Steadfast",
                          "Pathao",
                          "RedX",
                          "Paperfly",
                          "Sundarban",
                          "Manual",
                        ].map((c) => (
                          <SelectItem key={c} value={c}>
                            {c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      type="button"
                      size="sm"
                      disabled={!reconData}
                      onClick={() => {
                        setPrintKind("reconciliation");
                        window.setTimeout(
                          () => triggerPrint("a4-landscape"),
                          60,
                        );
                      }}
                    >
                      <Printer className="size-3.5" />
                      <span>Print / Save Reconciliation PDF (A4)</span>
                    </Button>
                  </div>
                </div>
                <PrintPdfHelperNote />
                {reconLoading ? (
                  <p className="py-8 text-center text-xs text-slate-500">
                    Loading courier orders...
                  </p>
                ) : !reconData || reconData.rows.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-500">
                    No courier parcels found for this filter.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Order</TableHead>
                          <TableHead>Tracking</TableHead>
                          <TableHead>Customer</TableHead>
                          <TableHead className="text-right">COD Due</TableHead>
                          <TableHead className="text-right">Delivery (Tk.)</TableHead>
                          <TableHead className="text-right">COD Fee %</TableHead>
                          <TableHead className="text-right">Net Payable</TableHead>
                          <TableHead className="text-right">Actual Payout (Tk.)</TableHead>
                          <TableHead className="text-right">Variance</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {reconData.rows.map((r, idx) => {
                          const comp = reconComputedRows[idx]!;
                          const ed = reconEdits[r.orderId];
                          const statusBadge =
                            comp.actualPayoutPaisa === null ? (
                              <Badge variant="outline">Pending</Badge>
                            ) : Math.abs(comp.variancePaisa) < 100 ? (
                              <Badge className="bg-emerald-100 text-emerald-800">
                                Matched
                              </Badge>
                            ) : comp.variancePaisa < 0 ? (
                              <Badge className="bg-rose-100 text-rose-800">
                                Short {formatBdtPaisa(Math.abs(comp.variancePaisa))}
                              </Badge>
                            ) : (
                              <Badge className="bg-blue-100 text-blue-800">
                                Excess +{formatBdtPaisa(comp.variancePaisa)}
                              </Badge>
                            );
                          return (
                            <TableRow key={r.orderId}>
                              <TableCell className="font-bold">
                                {r.orderNumber}
                              </TableCell>
                              <TableCell className="font-mono text-xs">
                                {r.trackingCode || "-"}
                              </TableCell>
                              <TableCell className="text-xs">
                                {r.customerName}
                              </TableCell>
                              <TableCell className="text-right font-semibold tabular-nums">
                                {formatBdtPaisa(r.codAmountPaisa)}
                              </TableCell>
                              <TableCell className="w-24">
                                <Input
                                  type="number"
                                  className="h-8 text-right text-xs"
                                  value={
                                    ed?.deliveryChargeTaka ??
                                    (r.deliveryZone === "inside_dhaka"
                                      ? "60"
                                      : "120")
                                  }
                                  onChange={(e) =>
                                    setReconEdits((prev) => ({
                                      ...prev,
                                      [r.orderId]: {
                                        deliveryChargeTaka: e.target.value,
                                        codFeePct:
                                          prev[r.orderId]?.codFeePct ?? "1",
                                        actualPayoutTaka:
                                          prev[r.orderId]?.actualPayoutTaka ??
                                          "",
                                      },
                                    }))
                                  }
                                />
                              </TableCell>
                              <TableCell className="w-20">
                                <Input
                                  type="number"
                                  step="0.1"
                                  className="h-8 text-right text-xs"
                                  value={ed?.codFeePct ?? "1"}
                                  onChange={(e) =>
                                    setReconEdits((prev) => ({
                                      ...prev,
                                      [r.orderId]: {
                                        deliveryChargeTaka:
                                          prev[r.orderId]?.deliveryChargeTaka ??
                                          (r.deliveryZone === "inside_dhaka"
                                            ? "60"
                                            : "120"),
                                        codFeePct: e.target.value,
                                        actualPayoutTaka:
                                          prev[r.orderId]?.actualPayoutTaka ??
                                          "",
                                      },
                                    }))
                                  }
                                />
                              </TableCell>
                              <TableCell className="text-right font-bold tabular-nums">
                                {formatBdtPaisa(comp.netPayablePaisa)}
                              </TableCell>
                              <TableCell className="w-28">
                                <Input
                                  type="number"
                                  placeholder="Enter Tk."
                                  className="h-8 text-right text-xs"
                                  value={ed?.actualPayoutTaka ?? ""}
                                  onChange={(e) =>
                                    setReconEdits((prev) => ({
                                      ...prev,
                                      [r.orderId]: {
                                        deliveryChargeTaka:
                                          prev[r.orderId]?.deliveryChargeTaka ??
                                          (r.deliveryZone === "inside_dhaka"
                                            ? "60"
                                            : "120"),
                                        codFeePct:
                                          prev[r.orderId]?.codFeePct ?? "1",
                                        actualPayoutTaka: e.target.value,
                                      },
                                    }))
                                  }
                                />
                              </TableCell>
                              <TableCell className="text-right">
                                {statusBadge}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </section>
            )}

            {activeTab === "purchase-orders" && (
              <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Supplier Purchase Orders ({purchaseOrders.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Formal supplier POs generated from low-stock restock items
                    </p>
                  </div>
                  <Button type="button" onClick={openCreatePoFromRestock}>
                    <PackagePlus className="size-4" />
                    <span>Create Supplier PO</span>
                  </Button>
                </div>
                {poLoading ? (
                  <p className="py-8 text-center text-xs text-slate-500">
                    Loading purchase orders...
                  </p>
                ) : purchaseOrders.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-500">
                    No purchase orders saved yet.
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>PO Number</TableHead>
                        <TableHead>Supplier</TableHead>
                        <TableHead className="text-right">Items</TableHead>
                        <TableHead className="text-right">Grand Total</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {purchaseOrders.map((po) => (
                        <TableRow key={po.id}>
                          <TableCell className="font-bold">
                            {po.poNumber}
                          </TableCell>
                          <TableCell>
                            <p className="font-semibold">{po.supplierName}</p>
                            <p className="text-xs text-slate-500">
                              {po.supplierPhone || "—"}
                            </p>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {po.items.length}
                          </TableCell>
                          <TableCell className="text-right font-bold tabular-nums">
                            {formatBdtPaisa(po.grandTotal)}
                          </TableCell>
                          <TableCell>
                            <Select
                              value={po.status}
                              onValueChange={(v) =>
                                void handleUpdatePoStatus(
                                  po.id,
                                  v as PurchaseOrderStatus,
                                )
                              }
                            >
                              <SelectTrigger className="h-8 w-32 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {PURCHASE_ORDER_STATUSES.map((st) => (
                                  <SelectItem key={st} value={st}>
                                    {st.toUpperCase()}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1.5">
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                onClick={() => {
                                  setActivePoPrint(po);
                                  setPrintKind("po");
                                  window.setTimeout(
                                    () => triggerPrint("a4"),
                                    60,
                                  );
                                }}
                              >
                                <Printer className="size-3" />
                                <span>Print / Save PDF</span>
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </section>
            )}

            {activeTab === "valuation" && (
              <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Dead Stock &amp; Inventory Valuation
                    </h2>
                    <p className="text-xs text-slate-500">
                      Basis: Retail selling price · Identify slow/dead inventory
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {([30, 60, 90] as const).map((d) => (
                      <Button
                        key={d}
                        type="button"
                        size="sm"
                        variant={deadDays === d ? "default" : "outline"}
                        onClick={() => {
                          setDeadDays(d);
                          void loadValuation(d);
                          void loadInventoryBrief(d, invBriefLang);
                        }}
                      >
                        {d}D Window
                      </Button>
                    ))}
                    <Button
                      type="button"
                      size="sm"
                      disabled={!valuationData}
                      onClick={() => {
                        setPrintKind("valuation");
                        window.setTimeout(
                          () => triggerPrint("a4-landscape"),
                          60,
                        );
                      }}
                    >
                      <Printer className="size-3.5" />
                      <span>Print / Save Valuation PDF (A4)</span>
                    </Button>
                  </div>
                </div>
                <PrintPdfHelperNote />

                <InventoryAiStrategyPanel
                  brief={invBrief}
                  loading={invBriefLoading}
                  language={invBriefLang}
                  includeInPrint={includeInvBriefInPrint}
                  onToggleIncludeInPrint={setIncludeInvBriefInPrint}
                  onChangeLanguage={(lang) => {
                    setInvBriefLang(lang);
                    void loadInventoryBrief(deadDays, lang);
                  }}
                  onRegenerate={() =>
                    void loadInventoryBrief(deadDays, invBriefLang, true)
                  }
                  onOpenClearanceModal={() => setClearanceOpen(true)}
                />

                <ReportAskAiBar
                  reportType="inventory_valuation"
                  deadDays={deadDays}
                  answer={invAskAnswer}
                  includeInPrint={includeInvAskInPrint}
                  onToggleIncludeInPrint={setIncludeInvAskInPrint}
                  onResult={(res) => {
                    setInvAskAnswer(res);
                    setIncludeInvAskInPrint(true);
                  }}
                />

                {valuationLoading || !valuationData ? (
                  <p className="py-8 text-center text-xs text-slate-500">
                    Calculating SKU valuation...
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-[10px] font-bold uppercase text-slate-500">
                          Total Units / SKUs
                        </p>
                        <p className="mt-1 text-lg font-extrabold text-slate-900">
                          {valuationData.summary.totalUnits} /{" "}
                          {valuationData.summary.totalSkus}
                        </p>
                      </div>
                      <div className="rounded-xl bg-indigo-50/70 p-3">
                        <p className="text-[10px] font-bold uppercase text-indigo-700">
                          Total Retail Value
                        </p>
                        <p className="mt-1 text-lg font-extrabold text-indigo-800">
                          {formatBdtPaisa(
                            valuationData.summary.totalRetailValuePaisa,
                          )}
                        </p>
                      </div>
                      <div className="rounded-xl bg-rose-50/70 p-3">
                        <p className="text-[10px] font-bold uppercase text-rose-700">
                          Dead Stock SKUs ({deadDays}D)
                        </p>
                        <p className="mt-1 text-lg font-extrabold text-rose-800">
                          {valuationData.summary.deadStockSkus} (
                          {valuationData.summary.deadStockUnits} pcs)
                        </p>
                      </div>
                      <div className="rounded-xl bg-amber-50/70 p-3">
                        <p className="text-[10px] font-bold uppercase text-amber-700">
                          Dead Stock Value
                        </p>
                        <p className="mt-1 text-lg font-extrabold text-amber-800">
                          {formatBdtPaisa(
                            valuationData.summary.deadStockValuePaisa,
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="max-h-96 overflow-y-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Status</TableHead>
                            <TableHead>SKU</TableHead>
                            <TableHead>Product Name</TableHead>
                            <TableHead>Variant / Size</TableHead>
                            <TableHead className="text-right">Stock</TableHead>
                            <TableHead className="text-right">30D Sold</TableHead>
                            <TableHead className="text-right">Last Sale</TableHead>
                            <TableHead className="text-right">Retail Value</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {valuationData.items.map((item) => {
                            const pillClass =
                              item.status === "dead"
                                ? "bg-rose-100 text-rose-800"
                                : item.status === "slow"
                                  ? "bg-amber-100 text-amber-800"
                                  : item.status === "low_stock"
                                    ? "bg-orange-100 text-orange-800"
                                    : item.status === "healthy"
                                      ? "bg-emerald-100 text-emerald-800"
                                      : "bg-slate-200 text-slate-700";
                            return (
                              <TableRow key={item.variantId}>
                                <TableCell>
                                  <span
                                    className={cn(
                                      "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                                      pillClass,
                                    )}
                                  >
                                    {item.status.replace("_", " ")}
                                  </span>
                                </TableCell>
                                <TableCell className="font-mono text-xs font-bold">
                                  {item.sku}
                                </TableCell>
                                <TableCell className="text-xs font-semibold text-slate-900">
                                  {item.productName}
                                </TableCell>
                                <TableCell className="text-xs text-slate-700">
                                  {formatVariantSizeColour(item.size, item.colour)}
                                </TableCell>
                                <TableCell className="text-right font-bold tabular-nums">
                                  {item.currentStock}
                                </TableCell>
                                <TableCell className="text-right tabular-nums">
                                  {item.soldLast30d}
                                </TableCell>
                                <TableCell className="text-right text-xs text-slate-500">
                                  {formatLastSaleLabel(item.daysSinceLastSale)}
                                </TableCell>
                                <TableCell className="text-right font-bold tabular-nums">
                                  {formatBdtPaisa(item.stockValuePaisa)}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  </>
                )}
              </section>
            )}

            {activeTab === "vouchers" && (
              <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Payment &amp; Refund Vouchers ({vouchers.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      All issued bKash, Nagad, Rocket, Bank &amp; Cash refund vouchers
                    </p>
                  </div>
                  <Input
                    value={voucherQuery}
                    onChange={(e) => {
                      const val = e.target.value;
                      setVoucherQuery(val);
                      void loadVouchers(val);
                    }}
                    placeholder="Search voucher no, account, TxID..."
                    className="max-w-xs"
                  />
                </div>
                {vouchersLoading ? (
                  <p className="py-8 text-center text-xs text-slate-500">
                    Loading vouchers...
                  </p>
                ) : vouchers.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-500">
                    No refund vouchers found. Issue one from any Order Detail page.
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Voucher</TableHead>
                        <TableHead>Order</TableHead>
                        <TableHead>Recipient</TableHead>
                        <TableHead>Method / Ref</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {vouchers.map((rv) => (
                        <TableRow key={rv.id}>
                          <TableCell className="font-bold">
                            {rv.voucherNumber}
                          </TableCell>
                          <TableCell>{rv.orderNumber || "—"}</TableCell>
                          <TableCell className="text-xs">
                            {rv.recipientName || "—"} ({rv.recipientPhone || "—"})
                          </TableCell>
                          <TableCell className="text-xs">
                            <span className="font-bold uppercase">{rv.method}</span>{" "}
                            · {rv.accountRef}
                            {rv.transactionId ? ` (${rv.transactionId})` : ""}
                          </TableCell>
                          <TableCell className="text-right font-bold text-emerald-700 tabular-nums">
                            {formatBdtPaisa(rv.amount)}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1.5">
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                onClick={() => {
                                  setActiveVoucherPrint(rv);
                                  setPrintKind("voucher");
                                  window.setTimeout(
                                    () => triggerPrint("a4"),
                                    60,
                                  );
                                }}
                              >
                                <Printer className="size-3" />
                                <span>Print / Save PDF</span>
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </section>
            )}

            {activeTab === "ai-digest" && (
              <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Executive AI Briefing &amp; High-Risk Digest ({month})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Printable 1-page management digest with KPIs &amp; flagged orders
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Button
                      type="button"
                      size="sm"
                      disabled={!digestData}
                      onClick={() => {
                        setPrintKind("ai-digest");
                        window.setTimeout(() => triggerPrint("a4"), 60);
                      }}
                    >
                      <Printer className="size-3.5" />
                      <span>Print / Save AI Digest PDF (A4)</span>
                    </Button>
                    <PrintPdfHelperNote />
                  </div>
                </div>
                {digestLoading || !digestData ? (
                  <p className="py-8 text-center text-xs text-slate-500">
                    Generating Executive Digest...
                  </p>
                ) : (
                  <div className="space-y-4 text-xs">
                    <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4">
                      <Badge className="mb-2">
                        {digestData.aiPowered ? "AI-Generated" : "Rule-Based"}
                      </Badge>
                      <p className="text-sm font-extrabold text-slate-900">
                        {digestData.headline}
                      </p>
                    </div>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                      <div className="rounded-xl border border-slate-200 p-3">
                        <p className="mb-1.5 font-bold text-emerald-700">
                          Highlights
                        </p>
                        <ul className="list-disc pl-4 space-y-1">
                          {digestData.highlights.map((h, i) => (
                            <li key={i}>{h}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-xl border border-slate-200 p-3">
                        <p className="mb-1.5 font-bold text-amber-700">
                          Warnings
                        </p>
                        <ul className="list-disc pl-4 space-y-1">
                          {digestData.warnings.map((w, i) => (
                            <li key={i}>{w}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-xl border border-slate-200 p-3">
                        <p className="mb-1.5 font-bold text-indigo-700">
                          Recommended Actions
                        </p>
                        <ul className="list-disc pl-4 space-y-1">
                          {digestData.recommendedActions.map((a, i) => (
                            <li key={i}>{a}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}
              </section>
            )}

            {activeTab === "summary" && (
              <>
            {/* Monthly Sales, Courier & Restock Pack */}
            {monthly && (
              <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">
                      Monthly Sales &amp; Courier Statement ({monthly.month})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Active Orders: {monthly.salesSummary.nonCancelledOrders} ·
                      Delivered:{" "}
                      {formatBdtPaisa(
                        monthly.salesSummary.deliveredRevenuePaisa,
                      )}{" "}
                      · COD {monthly.salesSummary.codOrdersCount} / bKash{" "}
                      {monthly.salesSummary.bkashOrdersCount}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          setMonthlyPrintSection("full");
                          setPrintKind("monthly");
                          window.setTimeout(
                            () => triggerPrint("a4-landscape"),
                            60,
                          );
                        }}
                      >
                        <Printer className="size-3.5" strokeWidth={1.9} />
                        <span>Print / Save Monthly PDF (A4)</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setMonthlyPrintSection("restock");
                          setPrintKind("monthly");
                          window.setTimeout(
                            () => triggerPrint("a4-landscape"),
                            60,
                          );
                        }}
                      >
                        <Boxes className="size-3.5" strokeWidth={1.9} />
                        <span>Print / Save Restock List PDF</span>
                      </Button>
                    </div>
                    <PrintPdfHelperNote />
                  </div>
                </div>

                <MonthlyAiTakeawaysPanel
                  analysis={monthlyAi}
                  loading={monthlyAiLoading}
                  language={monthlyAiLang}
                  includeInPrint={includeMonthlyAiInPrint}
                  onToggleIncludeInPrint={setIncludeMonthlyAiInPrint}
                  onChangeLanguage={(lang) => {
                    setMonthlyAiLang(lang);
                    void loadMonthlyAi(monthly.month, lang);
                  }}
                  onRegenerate={() =>
                    void loadMonthlyAi(monthly.month, monthlyAiLang, true)
                  }
                />

                <ReportAskAiBar
                  reportType="monthly_sales"
                  month={monthly.month}
                  answer={monthlyAskAnswer}
                  includeInPrint={includeMonthlyAskInPrint}
                  onToggleIncludeInPrint={setIncludeMonthlyAskInPrint}
                  onResult={(res) => {
                    setMonthlyAskAnswer(res);
                    setIncludeMonthlyAskInPrint(true);
                  }}
                />

                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                  {/* Courier Breakdown */}
                  <div className="overflow-hidden rounded-xl border border-slate-200/80">
                    <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-800">
                      <Truck className="size-3.5 text-indigo-600" />
                      <span>Courier Performance ({monthly.month})</span>
                    </div>
                    {monthly.courierSummary.length === 0 ? (
                      <div className="p-5 text-center text-xs text-slate-500">
                        No courier dispatches recorded for {monthly.month}.
                      </div>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Courier</TableHead>
                            <TableHead className="text-right">Sent</TableHead>
                            <TableHead className="text-right">Deliv.</TableHead>
                            <TableHead className="text-right">
                              Success %
                            </TableHead>
                            <TableHead className="text-right">
                              Collected
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {monthly.courierSummary.map((c) => (
                            <TableRow key={c.courierName}>
                              <TableCell className="font-bold">
                                {c.courierName}
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                {c.totalDispatched}
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                {c.deliveredCount}
                              </TableCell>
                              <TableCell className="text-right font-bold tabular-nums">
                                {c.successRatePct}%
                              </TableCell>
                              <TableCell className="text-right font-bold tabular-nums">
                                {formatBdtPaisa(c.codCollectedPaisa)}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </div>

                  {/* Restock List Preview */}
                  <div className="overflow-hidden rounded-xl border border-slate-200/80">
                    <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-800">
                      <span className="flex items-center gap-2">
                        <Boxes className="size-3.5 text-amber-600" />
                        <span>
                          Priority Restock List ({monthly.restockList.length})
                        </span>
                      </span>
                      <Button
                        type="button"
                        size="xs"
                        onClick={openCreatePoFromRestock}
                      >
                        <PackagePlus className="size-3" />
                        <span>Create Supplier PO</span>
                      </Button>
                    </div>
                    {monthly.restockList.length === 0 ? (
                      <div className="p-5 text-center text-xs text-slate-500">
                        All active SKUs have healthy stock coverage.
                      </div>
                    ) : (
                      <div className="max-h-64 overflow-y-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Priority</TableHead>
                              <TableHead>SKU / Variant</TableHead>
                              <TableHead className="text-right">
                                Stock
                              </TableHead>
                              <TableHead className="text-right">
                                Reorder
                              </TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {monthly.restockList.slice(0, 10).map((r) => (
                              <TableRow key={r.variantId}>
                                <TableCell>
                                  <div className="flex items-center gap-2">
                                    <Checkbox
                                      checked={selectedRestockIds.has(
                                        r.variantId,
                                      )}
                                      onCheckedChange={(c) => {
                                        setSelectedRestockIds((prev) => {
                                          const next = new Set(prev);
                                          if (c) next.add(r.variantId);
                                          else next.delete(r.variantId);
                                          return next;
                                        });
                                      }}
                                    />
                                    <Badge
                                      variant={
                                        r.priority === "URGENT"
                                          ? "destructive"
                                          : "secondary"
                                      }
                                    >
                                      {r.priority}
                                    </Badge>
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <p className="text-xs font-bold text-slate-900">
                                    {r.productName}
                                  </p>
                                  <p className="text-[11px] text-slate-500">
                                    {r.size}/{r.colour} · {r.sku}
                                  </p>
                                </TableCell>
                                <TableCell className="text-right font-bold tabular-nums">
                                  {r.currentStock}
                                </TableCell>
                                <TableCell className="text-right font-bold text-indigo-700 tabular-nums">
                                  +{r.recommendedReorderQty}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )}

            {sales && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                  <p className="text-[11px] font-bold uppercase text-slate-400">
                    Orders
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">
                    {sales.totals.orderCount}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                  <p className="text-[11px] font-bold uppercase text-slate-400">
                    Product Subtotal
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-indigo-700 tabular-nums">
                    {formatBdtPaisa(sales.totals.subtotalPaisa)}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                  <p className="text-[11px] font-bold uppercase text-slate-400">
                    Discounts
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-amber-600 tabular-nums">
                    {formatBdtPaisa(sales.totals.discountTotalPaisa)}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                  <p className="text-[11px] font-bold uppercase text-slate-400">
                    Grand Total
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-emerald-700 tabular-nums">
                    {formatBdtPaisa(sales.totals.grandTotalPaisa)}
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {/* Daily Sales */}
              <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                  <h2 className="text-sm font-bold text-slate-900">
                    Daily Sales Breakdown
                  </h2>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={downloading !== null}
                    onClick={() => void downloadCsv("sales")}
                  >
                    {downloading === "sales" ? (
                      <Loader2
                        className="size-3.5 animate-spin"
                        strokeWidth={2}
                      />
                    ) : (
                      <Download className="size-3.5" strokeWidth={1.9} />
                    )}
                    <span>Export CSV</span>
                  </Button>
                </div>
                {!sales || sales.rows.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    No sales recorded in this date range.
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead className="text-right">Orders</TableHead>
                        <TableHead className="text-right">Subtotal</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sales.rows.map((r) => (
                        <TableRow key={r.date}>
                          <TableCell className="font-bold tabular-nums">
                            {r.date}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {r.orderCount}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatBdtPaisa(r.subtotalPaisa)}
                          </TableCell>
                          <TableCell className="text-right font-bold tabular-nums">
                            {formatBdtPaisa(r.grandTotalPaisa)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </section>

              {/* Product Sales */}
              <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                  <h2 className="text-sm font-bold text-slate-900">
                    Product-Wise Sales
                  </h2>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={downloading !== null}
                    onClick={() => void downloadCsv("products")}
                  >
                    {downloading === "products" ? (
                      <Loader2
                        className="size-3.5 animate-spin"
                        strokeWidth={2}
                      />
                    ) : (
                      <Download className="size-3.5" strokeWidth={1.9} />
                    )}
                    <span>Export CSV</span>
                  </Button>
                </div>
                {!products || products.rows.length === 0 ? (
                  <div className="p-6 text-center text-xs text-muted-foreground">
                    No product sales in this date range.
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead className="text-right">Units Sold</TableHead>
                        <TableHead className="text-right">Revenue</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {products.rows.map((p) => (
                        <TableRow key={p.productId}>
                          <TableCell className="font-bold">
                            {p.productName}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {p.unitsSold}
                          </TableCell>
                          <TableCell className="text-right font-bold tabular-nums">
                            {formatBdtPaisa(p.revenuePaisa)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </section>
            </div>
              </>
            )}
          </>
        )}
      </div>

      {/* Create Supplier Purchase Order Modal */}
      <Dialog open={poModalOpen} onOpenChange={setPoModalOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Create Supplier Purchase Order (PO)</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSavePurchaseOrder} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label>Supplier Name *</Label>
                <Input
                  required
                  value={poSupplierName}
                  onChange={(e) => setPoSupplierName(e.target.value)}
                  placeholder="Factory / Wholesale Supplier"
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Supplier Phone</Label>
                <Input
                  value={poSupplierPhone}
                  onChange={(e) => setPoSupplierPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="mt-1"
                />
              </div>
              <div className="sm:col-span-2">
                <Label>Supplier Address</Label>
                <Input
                  value={poSupplierAddress}
                  onChange={(e) => setPoSupplierAddress(e.target.value)}
                  placeholder="Gazipur / Narayanganj / Dhaka..."
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Expected Delivery Date</Label>
                <Input
                  type="date"
                  value={poExpectedDate}
                  onChange={(e) => setPoExpectedDate(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Shipping Cost (Tk.)</Label>
                <Input
                  type="number"
                  min={0}
                  value={poShippingTaka}
                  onChange={(e) => setPoShippingTaka(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-slate-200 p-3">
              <p className="font-bold text-slate-900">
                Line Items ({poItemsDraft.length})
              </p>
              {poItemsDraft.map((item, idx) => (
                <div
                  key={`${item.sku}-${idx}`}
                  className="grid grid-cols-12 items-center gap-2 border-b border-slate-100 pb-2"
                >
                  <div className="col-span-5">
                    <p className="font-semibold text-slate-900">
                      {item.productName} ({item.variantLabel})
                    </p>
                    <p className="font-mono text-[10px] text-slate-500">
                      {item.sku}
                    </p>
                  </div>
                  <div className="col-span-3">
                    <Label className="text-[10px]">Qty</Label>
                    <Input
                      type="number"
                      min={1}
                      value={item.qty}
                      onChange={(e) => {
                        const qty = Math.max(
                          1,
                          Number.parseInt(e.target.value, 10) || 1,
                        );
                        setPoItemsDraft((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, qty } : row,
                          ),
                        );
                      }}
                      className="h-8"
                    />
                  </div>
                  <div className="col-span-4">
                    <Label className="text-[10px]">Unit Cost (Tk.)</Label>
                    <Input
                      type="number"
                      min={0}
                      value={item.unitCostTaka}
                      onChange={(e) => {
                        const unitCostTaka = Math.max(
                          0,
                          Number.parseFloat(e.target.value) || 0,
                        );
                        setPoItemsDraft((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, unitCostTaka } : row,
                          ),
                        );
                      }}
                      className="h-8"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label>Payment Terms</Label>
                <Textarea
                  value={poTerms}
                  onChange={(e) => setPoTerms(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Notes</Label>
                <Textarea
                  value={poNote}
                  onChange={(e) => setPoNote(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <PoGuardBanner
              guard={poGuard}
              loading={poGuardLoading}
              onRecheck={() => void runPoGuard(poItemsDraft)}
            />

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPoModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={poSaving}>
                {poSaving && <Loader2 className="size-4 animate-spin" />}
                <span>Save Purchase Order</span>
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ClearanceCopyModal
        open={clearanceOpen}
        onOpenChange={setClearanceOpen}
        deadItems={(valuationData?.items ?? []).filter(
          (i) => i.status === "dead" || i.status === "slow",
        )}
      />

      {printKind === "reconciliation" && (
        <CodReconciliationPrintSheet
          meta={reconData}
          rows={reconComputedRows}
          settings={settings}
        />
      )}
      {printKind === "po" && (
        <PurchaseOrderPrintSheet po={activePoPrint} settings={settings} />
      )}
      {printKind === "valuation" && (
        <InventoryValuationPrintSheet
          report={valuationData}
          settings={settings}
          aiBrief={invBrief}
          includeAiBrief={includeInvBriefInPrint}
          askAiNote={invAskAnswer}
          includeAskAiNote={includeInvAskInPrint}
        />
      )}
      {printKind === "voucher" && (
        <RefundVoucherPrintSheet
          voucher={activeVoucherPrint}
          layout="a4"
          settings={settings}
        />
      )}
      {printKind === "ai-digest" && (
        <AiDigestPrintSheet digest={digestData} settings={settings} />
      )}
      {printKind === "monthly" && (
        <MonthlyReportPrintSheet
          report={monthly}
          settings={settings}
          section={monthlyPrintSection}
          aiAnalysis={monthlyAi}
          includeAiAnalysis={includeMonthlyAiInPrint}
          askAiNote={monthlyAskAnswer}
          includeAskAiNote={includeMonthlyAskInPrint}
        />
      )}
    </>
  );
}

export default function ReportsPage() {
  return (
    <React.Suspense
      fallback={
        <div className="p-6 text-sm text-slate-500">Loading reports...</div>
      }
    >
      <ReportsPageContent />
    </React.Suspense>
  );
}
