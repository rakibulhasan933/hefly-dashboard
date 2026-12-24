"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Loader2,
  MessageCircle,
  Phone,
  Plus,
  Printer,
  Receipt,
  ShieldAlert,
  ShieldBan,
  Sparkles,
  Truck,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { CourierAssignModal } from "@/components/admin/courier-assign-modal";
import {
  ExchangeNotePrintSheet,
  PackingSlipPrintSheet,
  PrintPdfHelperNote,
  RefundVoucherPrintSheet,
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
  EXCHANGE_NOTE_STATUSES,
  formatBdtPaisa,
  ORDER_STATUSES,
  REFUND_VOUCHER_METHODS,
  RETURN_TYPES,
  type AdminExchangeNoteDto,
  type AdminOrderDetailDto,
  type AdminOrderRiskDto,
  type AdminRefundVoucherDto,
  type AdminSettingsPayload,
  type ExchangeNoteStatus,
  type OrderStatus,
  type RefundVoucherMethod,
  type ReturnType,
} from "@/lib/contracts";
import { formatVariantSizeColour } from "@/lib/pdf-fulfillment";
import { cn } from "@/lib/utils";

const confirmCallFormSchema = z.object({
  note: z.string().trim().min(2, "Enter confirmation call notes").max(500),
  confirmOrder: z.boolean(),
});
type ConfirmCallValues = z.infer<typeof confirmCallFormSchema>;

const markFakeFormSchema = z.object({
  reason: z.string().trim().min(2, "Enter reason").max(300),
  blockPhone: z.boolean(),
});
type MarkFakeValues = z.infer<typeof markFakeFormSchema>;

function toWaDigits(phone: string): string {
  const d = phone.replace(/\D/g, "");
  if (d.startsWith("01") && d.length === 11) return `88${d}`;
  return d;
}

export default function AdminOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const orderId = params.id;

  const [order, setOrder] = React.useState<AdminOrderDetailDto | null>(null);
  const [risk, setRisk] = React.useState<AdminOrderRiskDto | null>(null);
  const [settings, setSettings] = React.useState<AdminSettingsPayload | null>(null);
  const [aiTipLoading, setAiTipLoading] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [slipPaper, setSlipPaper] = React.useState<"1-up" | "a5">("1-up");
  const [includeInternalNote, setIncludeInternalNote] = React.useState(true);
  const [exchanges, setExchanges] = React.useState<AdminExchangeNoteDto[]>([]);
  const [refundVouchers, setRefundVouchers] = React.useState<
    AdminRefundVoucherDto[]
  >([]);
  const [activeExchangePrint, setActiveExchangePrint] =
    React.useState<AdminExchangeNoteDto | null>(null);
  const [activeVoucherPrint, setActiveVoucherPrint] =
    React.useState<AdminRefundVoucherDto | null>(null);
  const [docPaper, setDocPaper] = React.useState<"a4" | "a5">("a4");

  const [exchangeOpen, setExchangeOpen] = React.useState(false);
  const [exchangeType, setExchangeType] = React.useState<ReturnType>("exchange");
  const [exchangeReason, setExchangeReason] = React.useState("");
  const [exchangeReturnedIds, setExchangeReturnedIds] = React.useState<
    Set<string>
  >(new Set());
  const [exchangeReplacementText, setExchangeReplacementText] = React.useState("");
  const [exchangeExtraFeeTaka, setExchangeExtraFeeTaka] = React.useState("0");
  const [exchangeAdjTaka, setExchangeAdjTaka] = React.useState("0");
  const [exchangeNoteText, setExchangeNoteText] = React.useState("");
  const [exchangeSubmitting, setExchangeSubmitting] = React.useState(false);

  const [voucherOpen, setVoucherOpen] = React.useState(false);
  const [voucherMethod, setVoucherMethod] =
    React.useState<RefundVoucherMethod>("bkash");
  const [voucherAccount, setVoucherAccount] = React.useState("");
  const [voucherTxn, setVoucherTxn] = React.useState("");
  const [voucherAmountTaka, setVoucherAmountTaka] = React.useState("0");
  const [voucherReason, setVoucherReason] = React.useState("");
  const [voucherNoteText, setVoucherNoteText] = React.useState("");
  const [voucherSubmitting, setVoucherSubmitting] = React.useState(false);
  const [printMode, setPrintMode] = React.useState<"thermal" | "slip">("thermal");
  const { triggerPrint } = useDynamicPrint();

  const [nextStatus, setNextStatus] = React.useState<OrderStatus>("pending");
  const [statusNote, setStatusNote] = React.useState("");
  const [updatingStatus, setUpdatingStatus] = React.useState(false);

  const [courierModalOpen, setCourierModalOpen] = React.useState(false);
  const [copiedTracking, setCopiedTracking] = React.useState(false);
  const [bkashBusy, setBkashBusy] = React.useState(false);
  const [fakeOpen, setFakeOpen] = React.useState(false);

  const callForm = useForm<ConfirmCallValues>({
    resolver: zodResolver(confirmCallFormSchema),
    defaultValues: { note: "", confirmOrder: true },
  });

  const fakeForm = useForm<MarkFakeValues>({
    resolver: zodResolver(markFakeFormSchema),
    defaultValues: { reason: "Unreachable / fake COD order", blockPhone: false },
  });

  const loadOrder = React.useCallback(async () => {
    setLoading(true);
    try {
      const [data, riskRes, settingsRes, exchangeRes, voucherRes] =
        await Promise.all([
          adminApiFetch<AdminOrderDetailDto>(`/orders/${orderId}`),
          adminApiFetch<AdminOrderRiskDto>(`/ai/order-risk/${orderId}`).catch(
            () => null,
          ),
          adminApiFetch<AdminSettingsPayload>("/settings").catch(() => null),
          adminApiFetch<AdminExchangeNoteDto[]>(
            `/orders/${orderId}/exchanges`,
          ).catch(() => []),
          adminApiFetch<AdminRefundVoucherDto[]>(
            `/orders/${orderId}/refund-vouchers`,
          ).catch(() => []),
        ]);
      setOrder(data);
      setNextStatus(data.status);
      setVoucherAccount(data.shippingSnapshot.phone);
      setVoucherAmountTaka(String(Math.round(data.grandTotal / 100)));
      if (data.items.length > 0) {
        setExchangeReturnedIds(new Set([data.items[0]!.id]));
      }
      setExchanges(exchangeRes ?? []);
      setRefundVouchers(voucherRes ?? []);
      if (riskRes) setRisk(riskRes);
      if (settingsRes) setSettings(settingsRes);
    } catch (err) {
      const msg =
        err instanceof AdminApiError ? err.message : "Could not load order.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  React.useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  const handleAnalyzeRiskTip = async () => {
    setAiTipLoading(true);
    try {
      const updatedRisk = await adminApiFetch<AdminOrderRiskDto>(
        `/ai/order-risk/${orderId}`,
        { method: "POST" },
      );
      setRisk(updatedRisk);
      toast.success("Verification tip generated.");
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Could not generate AI risk tip.",
      );
    } finally {
      setAiTipLoading(false);
    }
  };

  const onConfirmCall = async (values: ConfirmCallValues) => {
    try {
      const updated = await adminApiFetch<AdminOrderDetailDto>(
        `/orders/${orderId}/confirm-call`,
        {
          method: "POST",
          body: JSON.stringify(values),
        },
      );
      setOrder(updated);
      setNextStatus(updated.status);
      callForm.reset({ note: "", confirmOrder: true });
      toast.success(
        values.confirmOrder
          ? "Call logged and order confirmed."
          : "Confirmation call logged.",
      );
    } catch (err) {
      const msg =
        err instanceof AdminApiError
          ? err.message
          : "Could not log confirmation call.";
      toast.error(msg);
    }
  };

  const handleUpdateStatus = async () => {
    setUpdatingStatus(true);
    try {
      const updated = await adminApiFetch<AdminOrderDetailDto>(
        `/orders/${orderId}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status: nextStatus,
            note: statusNote.trim() || undefined,
          }),
        },
      );
      setOrder(updated);
      setStatusNote("");
      toast.success(`Status updated to ${updated.status}.`);
    } catch (err) {
      const msg =
        err instanceof AdminApiError
          ? err.message
          : "Could not update order status.";
      toast.error(msg);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleBkashVerify = async (action: "approve" | "reject") => {
    setBkashBusy(true);
    try {
      const updated = await adminApiFetch<AdminOrderDetailDto>(
        `/orders/${orderId}/verify-bkash`,
        {
          method: "POST",
          body: JSON.stringify({ action }),
        },
      );
      setOrder(updated);
      toast.success(
        action === "approve"
          ? "bKash payment marked as paid."
          : "bKash payment rejected.",
      );
    } catch (err) {
      const msg =
        err instanceof AdminApiError
          ? err.message
          : "Could not verify bKash payment.";
      toast.error(msg);
    } finally {
      setBkashBusy(false);
    }
  };

  const handleCopyTracking = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedTracking(true);
      toast.success("Tracking ID copied");
      window.setTimeout(() => setCopiedTracking(false), 1800);
    } catch {
      toast.error("Could not copy tracking ID.");
    }
  };

  const onMarkFake = async (values: MarkFakeValues) => {
    try {
      const updated = await adminApiFetch<AdminOrderDetailDto>(
        `/orders/${orderId}/mark-fake`,
        {
          method: "POST",
          body: JSON.stringify(values),
        },
      );
      setOrder(updated);
      setNextStatus(updated.status);
      setFakeOpen(false);
      toast.success("Order marked fake, cancelled, and restocked.");
    } catch (err) {
      const msg =
        err instanceof AdminApiError
          ? err.message
          : "Could not mark order as fake.";
      toast.error(msg);
    }
  };

  if (loading || !order) {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-6 text-sm shadow-sm">
        <Loader2 className="size-4 animate-spin text-indigo-600" strokeWidth={2} />
        <span>Loading order...</span>
      </div>
    );
  }

  const phoneDigits = toWaDigits(order.phoneNormalized);

  const handlePrintThermal = () => {
    setActiveExchangePrint(null);
    setActiveVoucherPrint(null);
    setPrintMode("thermal");
    window.setTimeout(() => triggerPrint("thermal"), 40);
  };

  const handlePrintSlip = (paper: "1-up" | "a5") => {
    setActiveExchangePrint(null);
    setActiveVoucherPrint(null);
    setSlipPaper(paper);
    setPrintMode("slip");
    window.setTimeout(() => triggerPrint(paper === "a5" ? "a5" : "a4"), 40);
  };

  const handleCreateExchange = async (e: React.FormEvent) => {
    e.preventDefault();
    const pickedReturned = order.items
      .filter((it) => exchangeReturnedIds.has(it.id))
      .map((it) => ({
        sku: it.sku ?? null,
        productName: it.nameSnapshot,
        variantLabel: formatVariantSizeColour(it.size, it.colour),
        qty: it.qty,
        unitPrice: it.unitPrice,
      }));
    if (pickedReturned.length === 0) {
      toast.error("Select at least one returned item.");
      return;
    }
    const replacementItems = exchangeReplacementText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [
          prod = line,
          variantLabel = "Standard",
          qtyStr = "1",
          priceStr = "0",
        ] = line.split("|").map((s) => s.trim());
        return {
          sku: null,
          productName: prod,
          variantLabel,
          qty: Math.max(1, Number.parseInt(qtyStr, 10) || 1),
          unitPrice: Math.max(
            0,
            Math.round((Number.parseFloat(priceStr) || 0) * 100),
          ),
        };
      });

    setExchangeSubmitting(true);
    try {
      const created = await adminApiFetch<AdminExchangeNoteDto>(
        `/orders/${order.id}/exchanges`,
        {
          method: "POST",
          body: JSON.stringify({
            type: exchangeType,
            reason: exchangeReason.trim(),
            returnedItems: pickedReturned,
            replacementItems,
            extraDeliveryFee: Math.max(
              0,
              Math.round((Number.parseFloat(exchangeExtraFeeTaka) || 0) * 100),
            ),
            adjustmentAmount: Math.round(
              (Number.parseFloat(exchangeAdjTaka) || 0) * 100,
            ),
            note: exchangeNoteText.trim() || undefined,
          }),
        },
      );
      setExchanges((prev) => [created, ...prev]);
      setExchangeOpen(false);
      setExchangeReason("");
      setExchangeReplacementText("");
      setExchangeNoteText("");
      toast.success(`Exchange note ${created.noteNumber} created.`);
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Could not create exchange note.",
      );
    } finally {
      setExchangeSubmitting(false);
    }
  };

  const handleUpdateExchangeStatus = async (
    id: string,
    status: ExchangeNoteStatus,
  ) => {
    try {
      const updated = await adminApiFetch<AdminExchangeNoteDto>(
        `/exchanges/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        },
      );
      setExchanges((prev) => prev.map((x) => (x.id === id ? updated : x)));
      toast.success(`Exchange note updated to ${status}`);
    } catch (err) {
      toast.error(
        err instanceof AdminApiError ? err.message : "Could not update note.",
      );
    }
  };

  const handleCreateVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountPaisa = Math.round(
      (Number.parseFloat(voucherAmountTaka) || 0) * 100,
    );
    if (amountPaisa < 100) {
      toast.error("Enter refund amount >= Tk. 1");
      return;
    }
    setVoucherSubmitting(true);
    try {
      const created = await adminApiFetch<AdminRefundVoucherDto>(
        `/orders/${order.id}/refund-vouchers`,
        {
          method: "POST",
          body: JSON.stringify({
            method: voucherMethod,
            accountRef: voucherAccount.trim(),
            transactionId: voucherTxn.trim() || undefined,
            amount: amountPaisa,
            reason: voucherReason.trim(),
            note: voucherNoteText.trim() || undefined,
          }),
        },
      );
      setRefundVouchers((prev) => [created, ...prev]);
      setVoucherOpen(false);
      setVoucherTxn("");
      setVoucherReason("");
      setVoucherNoteText("");
      toast.success(`Refund voucher ${created.voucherNumber} issued.`);
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Could not issue refund voucher.",
      );
    } finally {
      setVoucherSubmitting(false);
    }
  };

  return (
    <>
    <div className="no-print space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/orders"
            className="inline-flex size-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-2xs hover:bg-slate-50"
            aria-label="Back to orders"
          >
            <ArrowLeft className="size-4" strokeWidth={1.9} />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                {order.orderNumber}
              </h1>
              <OrderStatusPill status={order.status} />
              <RiskScorePill
                score={risk?.score ?? order.riskScore}
                level={risk?.level}
                needsReview={order.needsReview}
              />
              {order.customerHistory && (
                <Badge
                  variant={
                    order.customerHistory.badge === "repeat_vip"
                      ? "success"
                      : order.customerHistory.badge === "high_return_risk"
                        ? "destructive"
                        : "secondary"
                  }
                >
                  {order.customerHistory.badgeLabel} (
                  {order.customerHistory.deliveredCount} Del /{" "}
                  {order.customerHistory.returnedCount} Ret)
                </Badge>
              )}
              {order.needsReview && order.confirmationCalledAt && (
                <Badge variant="success">
                  Review Cleared
                </Badge>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Placed {new Date(order.createdAt).toLocaleString("en-GB")}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`tel:${order.phoneNormalized}`}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
          >
            <Phone className="size-3.5" strokeWidth={1.9} />
            <span>Call</span>
          </a>

          {phoneDigits && (
            <a
              href={`https://wa.me/${phoneDigits}?text=${encodeURIComponent(
                `Hello ${order.shippingSnapshot.recipientName}, confirming your Hefly order ${order.orderNumber}.`,
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
            >
              <MessageCircle className="size-3.5" strokeWidth={1.9} />
              <span>WhatsApp</span>
            </a>
          )}

          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => setSlipPaper("1-up")}
              className={cn(
                "rounded-lg px-2.5 py-1.5 text-[11px] font-bold cursor-pointer",
                slipPaper === "1-up"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:text-slate-900",
              )}
            >
              A4
            </button>
            <button
              type="button"
              onClick={() => setSlipPaper("a5")}
              className={cn(
                "rounded-lg px-2.5 py-1.5 text-[11px] font-bold cursor-pointer",
                slipPaper === "a5"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:text-slate-900",
              )}
            >
              A5
            </button>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={handlePrintThermal}
          >
            <Printer className="size-4" strokeWidth={1.9} />
            <span>Print / Save Label (4×6)</span>
          </Button>

          <Button
            type="button"
            onClick={() => handlePrintSlip(slipPaper)}
          >
            <FileText className="size-4" strokeWidth={1.9} />
            <span>
              Print / Save Slip ({slipPaper === "a5" ? "A5" : "A4"})
            </span>
          </Button>

          <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700">
            <Checkbox
              checked={!includeInternalNote}
              onCheckedChange={(c) => setIncludeInternalNote(!c)}
            />
            <span>Hide note before boxing</span>
          </label>

          {order.status !== "cancelled" && order.status !== "delivered" && (
            <Button
              type="button"
              variant="destructive"
              onClick={() => setFakeOpen(true)}
            >
              <ShieldBan className="size-4" strokeWidth={1.9} />
              <span>Mark Fake</span>
            </Button>
          )}
          <PrintPdfHelperNote className="w-full text-right" />
        </div>
      </div>

      {/* Needs Review Warning */}
      {order.needsReview && !order.confirmationCalledAt && (
        <div className="no-print flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50/80 p-4 text-xs">
          <ShieldAlert
            className="mt-0.5 size-4 shrink-0 text-rose-600"
            strokeWidth={2}
          />
          <div>
            <p className="font-bold text-rose-800">
              Confirmation Call Required Before Confirm / Courier
            </p>
            <p className="mt-1 text-rose-700/90">
              Risk Score: <strong>{risk?.score ?? order.riskScore}/100</strong> · Flags:{" "}
              {order.riskFlags.length > 0
                ? order.riskFlags.join(", ")
                : "manual review"}
              . Log a confirmation call below to clear this hold.
            </p>
          </div>
        </div>
      )}

      {/* AI COD Risk Assessment Card */}
      {risk && (
        <section className="no-print rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <RiskScorePill score={risk.score} level={risk.level} />
              <h2 className="text-sm font-bold text-slate-900">
                COD Fake &amp; Fraud Risk Analysis
              </h2>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={aiTipLoading}
              onClick={handleAnalyzeRiskTip}
            >
              {aiTipLoading ? (
                <Loader2 className="size-3.5 animate-spin" strokeWidth={2} />
              ) : (
                <Sparkles className="size-3.5 text-indigo-600" strokeWidth={2} />
              )}
              <span>{risk.aiTip ? "Refresh AI Tip" : "Get AI Verification Tip"}</span>
            </Button>
          </div>

          <ul className="flex flex-wrap gap-2 text-xs">
            {risk.reasons.map((reason, idx) => (
              <li
                key={idx}
                className={cn(
                  "rounded-full border px-3 py-1 font-medium",
                  risk.level === "HIGH"
                    ? "border-rose-200 bg-rose-50/70 text-rose-700"
                    : risk.level === "MEDIUM"
                      ? "border-amber-200 bg-amber-50/70 text-amber-700"
                      : "border-emerald-200 bg-emerald-50/70 text-emerald-700",
                )}
              >
                {reason}
              </li>
            ))}
          </ul>

          {risk.aiTip && (
            <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/60 p-3 text-xs text-indigo-900 flex items-start gap-2">
              <Sparkles className="size-4 shrink-0 text-indigo-600 mt-0.5" strokeWidth={2} />
              <div>
                <span className="font-bold">
                  {risk.aiPowered ? "AI Verification Tip: " : "Verification Tip: "}
                </span>
                <span>{risk.aiTip}</span>
              </div>
            </div>
          )}
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Items + Shipping + Timeline */}
        <div className="xl:col-span-7 space-y-6">
          {/* Items & Totals */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-slate-900">
                Order Items ({order.items.length})
              </h2>
              <Badge variant="secondary" className="capitalize">
                {order.deliveryZone.replace("_", " ")}
              </Badge>
            </div>

            <ul className="divide-y divide-slate-100">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-3">
                  {item.imageUrlSnapshot && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={item.imageUrlSnapshot}
                      alt={item.nameSnapshot}
                      className="size-14 rounded-xl border border-slate-200 object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-sm text-slate-900">
                      {item.nameSnapshot}
                    </p>
                    <p className="text-xs text-slate-500">
                      Size {item.size} · {item.colour} · Qty {item.qty} ×{" "}
                      {formatBdtPaisa(item.unitPrice)}
                    </p>
                  </div>
                  <span className="font-bold text-sm text-slate-900 tabular-nums">
                    {formatBdtPaisa(item.lineTotal)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="space-y-1.5 border-t border-slate-100 pt-3 text-sm tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-500">Subtotal</span>
                <span className="text-slate-900">{formatBdtPaisa(order.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Delivery</span>
                <span className="text-slate-900">{formatBdtPaisa(order.deliveryCharge)}</span>
              </div>
              {order.discountTotal > 0 && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>Discount</span>
                  <span>-{formatBdtPaisa(order.discountTotal)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-100 pt-2 text-base font-extrabold text-slate-900">
                <span>Grand Total (COD: {formatBdtPaisa(order.codAmount)})</span>
                <span>{formatBdtPaisa(order.grandTotal)}</span>
              </div>
            </div>
          </section>

          {/* Shipping & Campaign Source */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm space-y-1.5 text-xs">
              <h3 className="font-bold uppercase tracking-wider text-slate-400 text-[11px]">
                Shipping Snapshot
              </h3>
              <p className="text-sm font-bold text-slate-900">
                {order.shippingSnapshot.recipientName}
              </p>
              <p className="font-semibold text-slate-700 tabular-nums">
                {order.phoneNormalized}
              </p>
              <p className="text-slate-500">
                {order.shippingSnapshot.addressLine},{" "}
                {order.shippingSnapshot.area}, {order.shippingSnapshot.district}
              </p>
              {order.confirmationCalledAt && (
                <p className="pt-2 text-emerald-700 font-semibold">
                  Call logged:{" "}
                  {new Date(order.confirmationCalledAt).toLocaleString("en-GB")}
                  {order.confirmationNote ? ` — "${order.confirmationNote}"` : ""}
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm space-y-2 text-xs">
              <h3 className="font-bold uppercase tracking-wider text-slate-400 text-[11px]">
                Payment &amp; Attribution
              </h3>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Method</span>
                <strong className="text-slate-900">
                  {order.paymentMethod === "bkash_manual"
                    ? "bKash Manual"
                    : "Cash on Delivery"}
                </strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Payment</span>
                <PaymentStatusPill status={order.paymentStatus} />
              </div>
              {order.bkashTxnId && (
                <p>
                  <strong>bKash Txn ID:</strong> {order.bkashTxnId}
                </p>
              )}
              {order.campaignSource && (
                <p className="pt-1 text-slate-500">
                  <strong>Campaign:</strong>{" "}
                  {Object.entries(order.campaignSource)
                    .filter(([, v]) => Boolean(v))
                    .map(([k, v]) => `${k}=${v}`)
                    .join(" · ") || "Direct"}
                </p>
              )}
            </div>
          </section>

          {/* Status History */}
          <section className="no-print rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-bold text-slate-900">
              Status History
            </h2>
            <ol className="space-y-2.5 border-l-2 border-indigo-100 pl-4 text-xs">
              {order.statusHistory.map((h) => (
                <li key={h.id}>
                  <p className="font-bold text-slate-800 uppercase">
                    {h.fromStatus ? `${h.fromStatus} → ` : ""}
                    {h.toStatus}{" "}
                    <span className="text-slate-400 font-medium">({h.actor})</span>
                  </p>
                  {h.note && <p className="text-slate-600">{h.note}</p>}
                  <p className="text-[11px] text-slate-400">
                    {new Date(h.createdAt).toLocaleString("en-GB")}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Right: Operational Actions */}
        <div className="no-print xl:col-span-5 space-y-5">
          {/* Log Confirmation Call */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2.5">
              1. Confirmation Call
            </h2>
            <form
              onSubmit={callForm.handleSubmit(onConfirmCall)}
              className="space-y-3"
            >
              <div>
                <Label htmlFor="call-note">Call Summary / Verification Note</Label>
                <Textarea
                  id="call-note"
                  placeholder="Customer confirmed address and delivery timing..."
                  className="mt-1.5"
                  {...callForm.register("note")}
                />
                {callForm.formState.errors.note && (
                  <p className="mt-1 text-xs text-rose-600">
                    {callForm.formState.errors.note.message}
                  </p>
                )}
              </div>

              {order.status === "pending" && (
                <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                  <Checkbox
                    checked={callForm.watch("confirmOrder")}
                    onCheckedChange={(checked) =>
                      callForm.setValue("confirmOrder", Boolean(checked))
                    }
                  />
                  <span>Also move status to Confirmed</span>
                </label>
              )}

              <Button
                type="submit"
                disabled={callForm.formState.isSubmitting}
                className="w-full"
              >
                {callForm.formState.isSubmitting && (
                  <Loader2 className="size-4 animate-spin" strokeWidth={2} />
                )}
                <span>Log Confirmation Call</span>
              </Button>
            </form>
          </section>

          {/* bKash Verification */}
          {order.paymentMethod === "bkash_manual" && (
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-3">
              <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2.5">
                bKash Verification
              </h2>
              <p className="text-xs text-slate-600">
                Txn ID: <strong className="uppercase text-slate-900">{order.bkashTxnId}</strong>{" "}
                · Status: <strong>{order.paymentStatus}</strong>
              </p>
              {order.paymentStatus === "pending_verification" && (
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    disabled={bkashBusy}
                    onClick={() => handleBkashVerify("approve")}
                  >
                    {bkashBusy && (
                      <Loader2 className="size-3.5 animate-spin" strokeWidth={2} />
                    )}
                    <CheckCircle2 className="size-3.5" strokeWidth={2} />
                    <span>Approve Paid</span>
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={bkashBusy}
                    onClick={() => handleBkashVerify("reject")}
                  >
                    <span>Reject</span>
                  </Button>
                </div>
              )}
            </section>
          )}

          {/* Courier Integration */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h2 className="text-sm font-bold text-slate-900">
                2. Courier Integration
              </h2>
              {(order.courierName || order.courierProvider) && (
                <div className="flex items-center gap-1.5">
                  <Badge variant="outline">
                    {order.courierName || order.courierProvider}
                  </Badge>
                  <Badge variant="secondary">
                    {order.courierMode === "api" ||
                    order.courierProvider === "steadfast" ||
                    order.courierProvider === "steadfast_api"
                      ? "API"
                      : "Manual"}
                  </Badge>
                </div>
              )}
            </div>

            {order.courierName ||
            order.courierProvider ||
            order.courierTrackingCode ||
            order.trackingCode ? (
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs space-y-1.5">
                <p>
                  <strong>Courier:</strong>{" "}
                  {order.courierName || order.courierProvider}
                </p>
                {order.consignmentId && (
                  <p>
                    <strong>Consignment ID:</strong> {order.consignmentId}
                  </p>
                )}
                {(order.courierTrackingCode || order.trackingCode) && (
                  <div className="flex items-center justify-between gap-2">
                    <p>
                      <strong>Tracking ID:</strong>{" "}
                      <span className="font-bold tabular-nums">
                        {order.courierTrackingCode || order.trackingCode}
                      </span>
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyTracking(
                          (order.courierTrackingCode || order.trackingCode)!,
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50 cursor-pointer"
                    >
                      {copiedTracking ? (
                        <Check className="size-3 text-emerald-600" strokeWidth={2} />
                      ) : (
                        <Copy className="size-3" strokeWidth={1.8} />
                      )}
                      <span>{copiedTracking ? "Copied" : "Copy"}</span>
                    </button>
                  </div>
                )}
                {order.courierNote && (
                  <p>
                    <strong>Note:</strong> {order.courierNote}
                  </p>
                )}
                {order.dispatchedAt && (
                  <p className="text-slate-500">
                    Dispatched:{" "}
                    {new Date(order.dispatchedAt).toLocaleString("en-GB")}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Send this order via Steadfast (Auto API) or assign a manual
                courier (Pathao, RedX, Paperfly, Sundarban, or custom).
              </p>
            )}

            <Button
              type="button"
              disabled={
                order.status === "cancelled" ||
                order.status === "returned" ||
                (order.needsReview && !order.confirmationCalledAt)
              }
              onClick={() => setCourierModalOpen(true)}
              className="w-full"
            >
              <Truck className="size-4" strokeWidth={1.9} />
              <span>
                {order.courierName || order.courierProvider
                  ? "Edit Courier"
                  : "Send to Courier"}
              </span>
            </Button>
          </section>

          {/* Status Transition */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2.5">
              3. Update Status
            </h2>
            <Select
              value={nextStatus}
              onValueChange={(v) => setNextStatus(v as OrderStatus)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ORDER_STATUSES.map((st) => (
                  <SelectItem key={st} value={st}>
                    {st.replace("_", " ").toUpperCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              value={statusNote}
              onChange={(e) => setStatusNote(e.target.value)}
              placeholder="Optional status note"
            />
            <Button
              type="button"
              variant="outline"
              disabled={updatingStatus || nextStatus === order.status}
              onClick={handleUpdateStatus}
              className="w-full"
            >
              {updatingStatus && (
                <Loader2 className="size-4 animate-spin" strokeWidth={2} />
              )}
              <span>Apply Status</span>
            </Button>
          </section>

          {/* 4. Exchange / Return Notes */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <ArrowLeftRight className="size-4 text-indigo-600" />
                <h2 className="text-sm font-bold text-slate-900">
                  4. Exchange / Return Notes
                </h2>
              </div>
              <Button
                type="button"
                size="xs"
                onClick={() => setExchangeOpen(true)}
              >
                <Plus className="size-3.5" />
                <span>Create Note</span>
              </Button>
            </div>
            {exchanges.length === 0 ? (
              <p className="text-xs text-slate-500">
                No exchange or return notes logged for this order.
              </p>
            ) : (
              <div className="space-y-2.5">
                {exchanges.map((ex) => (
                  <div
                    key={ex.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-slate-900">
                          {ex.noteNumber}
                        </span>{" "}
                        <Badge variant="outline" className="ml-1 uppercase">
                          {ex.type}
                        </Badge>
                      </div>
                      <Select
                        value={ex.status}
                        onValueChange={(v) =>
                          void handleUpdateExchangeStatus(
                            ex.id,
                            v as ExchangeNoteStatus,
                          )
                        }
                      >
                        <SelectTrigger className="h-7 w-28 text-[11px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {EXCHANGE_NOTE_STATUSES.map((st) => (
                            <SelectItem key={st} value={st}>
                              {st.replace("_", " ").toUpperCase()}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <p className="text-slate-600">{ex.reason}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="font-semibold text-slate-800">
                        Net:{" "}
                        {ex.netDifference > 0
                          ? `Customer pays ${formatBdtPaisa(ex.netDifference)}`
                          : ex.netDifference < 0
                            ? `Store refunds ${formatBdtPaisa(Math.abs(ex.netDifference))}`
                            : "৳0"}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => {
                            setActiveVoucherPrint(null);
                            setActiveExchangePrint(ex);
                            setDocPaper(slipPaper === "a5" ? "a5" : "a4");
                            window.setTimeout(
                              () =>
                                triggerPrint(slipPaper === "a5" ? "a5" : "a4"),
                              70,
                            );
                          }}
                        >
                          <Printer className="size-3" />
                          <span>Print / Save PDF</span>
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 5. Refund Vouchers */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <Receipt className="size-4 text-emerald-600" />
                <h2 className="text-sm font-bold text-slate-900">
                  5. Refund Vouchers
                </h2>
              </div>
              <Button
                type="button"
                size="xs"
                onClick={() => setVoucherOpen(true)}
              >
                <Plus className="size-3.5" />
                <span>Issue Voucher</span>
              </Button>
            </div>
            {refundVouchers.length === 0 ? (
              <p className="text-xs text-slate-500">
                No payment refund vouchers issued yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {refundVouchers.map((rv) => (
                  <div
                    key={rv.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">
                        {rv.voucherNumber}
                      </span>
                      <Badge variant="outline" className="uppercase">
                        {rv.method}
                      </Badge>
                    </div>
                    <p className="font-extrabold text-emerald-700 tabular-nums">
                      {formatBdtPaisa(rv.amount)}
                    </p>
                    <p className="text-slate-600">
                      {rv.accountRef}
                      {rv.transactionId ? (
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard.writeText(
                              rv.transactionId || "",
                            );
                            toast.success("TxID copied");
                          }}
                          className="ml-2 inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-indigo-600 hover:underline"
                        >
                          <span>TxID: {rv.transactionId}</span>
                          <Copy className="size-3" />
                        </button>
                      ) : null}
                    </p>
                    <div className="flex items-center justify-end gap-1.5 pt-1">
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => {
                          setActiveExchangePrint(null);
                          setActiveVoucherPrint(rv);
                          setDocPaper(slipPaper === "a5" ? "a5" : "a4");
                          window.setTimeout(
                            () =>
                              triggerPrint(slipPaper === "a5" ? "a5" : "a4"),
                            70,
                          );
                        }}
                      >
                        <Printer className="size-3" />
                        <span>Print / Save PDF</span>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <CourierAssignModal
        order={order}
        open={courierModalOpen}
        onOpenChange={setCourierModalOpen}
        onSuccess={(updated) => {
          setOrder(updated);
          setNextStatus(updated.status);
        }}
      />

      {/* Mark as Fake Modal */}
      <Dialog open={fakeOpen} onOpenChange={setFakeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark Order {order.orderNumber} as Fake</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={fakeForm.handleSubmit(onMarkFake)}
            className="space-y-4"
          >
            <div>
              <Label htmlFor="fake-reason">Reason</Label>
              <Input
                id="fake-reason"
                className="mt-1.5"
                {...fakeForm.register("reason")}
              />
            </div>

            <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
              <Checkbox
                checked={fakeForm.watch("blockPhone")}
                onCheckedChange={(checked) =>
                  fakeForm.setValue("blockPhone", Boolean(checked))
                }
              />
              <span>
                Also add {order.phoneNormalized} to customer blocklist
              </span>
            </label>

            <div className="flex gap-2">
              <Button
                type="submit"
                variant="destructive"
                disabled={fakeForm.formState.isSubmitting}
                className="flex-1"
              >
                {fakeForm.formState.isSubmitting && (
                  <Loader2 className="size-4 animate-spin" strokeWidth={2} />
                )}
                <span>Confirm Fake &amp; Restock</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setFakeOpen(false)}
              >
                Cancel
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>

      {/* Create Exchange / Return Modal */}
      <Dialog open={exchangeOpen} onOpenChange={setExchangeOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create Exchange / Return Note</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateExchange} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Type</Label>
                <Select
                  value={exchangeType}
                  onValueChange={(v) => setExchangeType(v as ReturnType)}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {RETURN_TYPES.map((rt) => (
                      <SelectItem key={rt} value={rt}>
                        {rt.toUpperCase()}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Extra Delivery Fee (Tk.)</Label>
                <Input
                  type="number"
                  min={0}
                  value={exchangeExtraFeeTaka}
                  onChange={(e) => setExchangeExtraFeeTaka(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>
            <div>
              <Label>Reason *</Label>
              <Input
                required
                value={exchangeReason}
                onChange={(e) => setExchangeReason(e.target.value)}
                placeholder="Size issue, damaged parcel, colour swap..."
                className="mt-1"
              />
            </div>
            <div>
              <Label>Returned Items from Order</Label>
              <div className="mt-1 space-y-1.5 rounded-xl border border-slate-200 p-2.5">
                {order.items.map((it) => (
                  <label
                    key={it.id}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="flex items-center gap-2">
                      <Checkbox
                        checked={exchangeReturnedIds.has(it.id)}
                        onCheckedChange={(c) => {
                          setExchangeReturnedIds((prev) => {
                            const next = new Set(prev);
                            if (c) next.add(it.id);
                            else next.delete(it.id);
                            return next;
                          });
                        }}
                      />
                      <span>
                        {it.nameSnapshot} ({it.colour}/{it.size}) × {it.qty}
                      </span>
                    </span>
                    <span className="font-bold">
                      {formatBdtPaisa(it.unitPrice)}
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <Label>
                Replacement Items (Optional — 1 per line: Product | Variant |
                Qty | UnitTk)
              </Label>
              <Textarea
                value={exchangeReplacementText}
                onChange={(e) => setExchangeReplacementText(e.target.value)}
                placeholder="Oversized Heavyweight Tee | Black / L | 1 | 990"
                className="mt-1"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Adjustment (Tk., +/-)</Label>
                <Input
                  type="number"
                  value={exchangeAdjTaka}
                  onChange={(e) => setExchangeAdjTaka(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Internal Note</Label>
                <Input
                  value={exchangeNoteText}
                  onChange={(e) => setExchangeNoteText(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setExchangeOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={exchangeSubmitting}>
                {exchangeSubmitting && (
                  <Loader2 className="size-4 animate-spin" />
                )}
                <span>Save Exchange Note</span>
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Issue Refund Voucher Modal */}
      <Dialog open={voucherOpen} onOpenChange={setVoucherOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Issue Payment Refund Voucher</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateVoucher} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Method</Label>
                <Select
                  value={voucherMethod}
                  onValueChange={(v) =>
                    setVoucherMethod(v as RefundVoucherMethod)
                  }
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {REFUND_VOUCHER_METHODS.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m.toUpperCase()}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Amount (Tk.) *</Label>
                <Input
                  type="number"
                  min={1}
                  required
                  value={voucherAmountTaka}
                  onChange={(e) => setVoucherAmountTaka(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>
            <div>
              <Label>Account / Wallet Ref *</Label>
              <Input
                required
                value={voucherAccount}
                onChange={(e) => setVoucherAccount(e.target.value)}
                placeholder="017XXXXXXXX or Bank Acc"
                className="mt-1"
              />
            </div>
            <div>
              <Label>Transaction ID (Optional)</Label>
              <Input
                value={voucherTxn}
                onChange={(e) => setVoucherTxn(e.target.value)}
                placeholder="bKash/Nagad/Bank TrxID"
                className="mt-1"
              />
            </div>
            <div>
              <Label>Refund Reason *</Label>
              <Input
                required
                value={voucherReason}
                onChange={(e) => setVoucherReason(e.target.value)}
                placeholder="Returned parcel, order cancelled after advance payment..."
                className="mt-1"
              />
            </div>
            <div>
              <Label>Note</Label>
              <Input
                value={voucherNoteText}
                onChange={(e) => setVoucherNoteText(e.target.value)}
                className="mt-1"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setVoucherOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={voucherSubmitting}>
                {voucherSubmitting && (
                  <Loader2 className="size-4 animate-spin" />
                )}
                <span>Issue Refund Voucher</span>
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

    {activeExchangePrint ? (
      <ExchangeNotePrintSheet
        note={activeExchangePrint}
        order={order}
        layout={docPaper}
        settings={settings}
      />
    ) : activeVoucherPrint ? (
      <RefundVoucherPrintSheet
        voucher={activeVoucherPrint}
        order={order}
        layout={docPaper}
        settings={settings}
      />
    ) : printMode === "thermal" ? (
      <ThermalLabelPrintSheet orders={[order]} settings={settings} />
    ) : (
      <PackingSlipPrintSheet
        orders={[order]}
        layout={slipPaper}
        settings={settings}
        includeInternalNote={includeInternalNote}
      />
    )}
    </>
  );
}
