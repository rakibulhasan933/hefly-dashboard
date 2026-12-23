"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  MessageCircle,
  Phone,
  Printer,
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
  formatBdtPaisa,
  ORDER_STATUSES,
  type AdminOrderDetailDto,
  type AdminOrderRiskDto,
  type OrderStatus,
} from "@/lib/contracts";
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
  const [aiTipLoading, setAiTipLoading] = React.useState(false);
  const [loading, setLoading] = React.useState(true);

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
      const [data, riskRes] = await Promise.all([
        adminApiFetch<AdminOrderDetailDto>(`/orders/${orderId}`),
        adminApiFetch<AdminOrderRiskDto>(`/ai/order-risk/${orderId}`).catch(
          () => null,
        ),
      ]);
      setOrder(data);
      setNextStatus(data.status);
      if (riskRes) setRisk(riskRes);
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

  return (
    <div className="space-y-6">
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

          <Button
            type="button"
            variant="outline"
            onClick={() => window.print()}
          >
            <Printer className="size-4" strokeWidth={1.9} />
            <span>Print Label</span>
          </Button>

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
  );
}
