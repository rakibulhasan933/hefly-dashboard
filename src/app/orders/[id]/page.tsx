"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Phone,
  Printer,
  ShieldAlert,
  ShieldBan,
  Truck,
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
import { Textarea } from "@/components/ui/textarea";
import { AdminApiError, adminApiFetch } from "@/lib/api";
import {
  formatBdtPaisa,
  ORDER_STATUSES,
  type AdminOrderDetailDto,
  type OrderStatus,
} from "@/lib/contracts";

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
  const [loading, setLoading] = React.useState(true);

  const [nextStatus, setNextStatus] = React.useState<OrderStatus>("pending");
  const [statusNote, setStatusNote] = React.useState("");
  const [updatingStatus, setUpdatingStatus] = React.useState(false);

  const [bookingCourier, setBookingCourier] = React.useState(false);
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
      const data = await adminApiFetch<AdminOrderDetailDto>(
        `/orders/${orderId}`,
      );
      setOrder(data);
      setNextStatus(data.status);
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

  const handleBookCourier = async () => {
    setBookingCourier(true);
    try {
      const updated = await adminApiFetch<AdminOrderDetailDto>(
        `/orders/${orderId}/book-courier`,
        { method: "POST" },
      );
      setOrder(updated);
      setNextStatus(updated.status);
      toast.success("Courier booked and order marked shipped.");
    } catch (err) {
      const msg =
        err instanceof AdminApiError
          ? err.message
          : "Could not book courier.";
      toast.error(msg);
    } finally {
      setBookingCourier(false);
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
      <div className="flex items-center gap-2 border border-border bg-white p-6 text-sm">
        <Loader2 className="size-4 animate-spin" strokeWidth={2} />
        <span>Loading order...</span>
      </div>
    );
  }

  const phoneDigits = toWaDigits(order.phoneNormalized);

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <Link
            href="/orders"
            className="inline-flex size-9 items-center justify-center border border-border bg-white hover:bg-muted"
            aria-label="Back to orders"
          >
            <ArrowLeft className="size-4" strokeWidth={1.9} />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-black uppercase tracking-tight">
                {order.orderNumber}
              </h1>
              <Badge variant="outline">{order.status.replace("_", " ")}</Badge>
              {order.needsReview && !order.confirmationCalledAt && (
                <Badge variant="destructive">
                  Needs Review ({order.riskScore})
                </Badge>
              )}
              {order.needsReview && order.confirmationCalledAt && (
                <Badge variant="outline">
                  Review Cleared ({order.riskScore})
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Placed {new Date(order.createdAt).toLocaleString("en-GB")}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`tel:${order.phoneNormalized}`}
            className="inline-flex h-9 items-center gap-1.5 border border-border bg-white px-3 text-xs font-bold uppercase hover:bg-muted"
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
              className="inline-flex h-9 items-center gap-1.5 border border-border bg-white px-3 text-xs font-bold uppercase hover:bg-muted"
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
        <div className="no-print flex items-start gap-3 border border-destructive bg-white p-4 text-xs">
          <ShieldAlert
            className="mt-0.5 size-4 shrink-0 text-destructive"
            strokeWidth={2}
          />
          <div>
            <p className="font-extrabold uppercase text-destructive">
              Confirmation Call Required Before Confirm / Courier
            </p>
            <p className="mt-1 text-muted-foreground">
              Risk Score: <strong>{order.riskScore}</strong> · Flags:{" "}
              {order.riskFlags.length > 0
                ? order.riskFlags.join(", ")
                : "manual review"}
              . Log a confirmation call below to clear this hold.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Items + Shipping + Timeline */}
        <div className="xl:col-span-7 space-y-6">
          {/* Items & Totals (Printable Invoice Section) */}
          <section className="border border-border bg-white p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-sm font-extrabold uppercase tracking-wider">
                Order Items ({order.items.length})
              </h2>
              <span className="text-xs font-bold uppercase text-muted-foreground">
                {order.deliveryZone.replace("_", " ")}
              </span>
            </div>

            <ul className="divide-y divide-border">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-3">
                  {item.imageUrlSnapshot && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={item.imageUrlSnapshot}
                      alt={item.nameSnapshot}
                      className="size-14 border border-border object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-sm">{item.nameSnapshot}</p>
                    <p className="text-xs text-muted-foreground">
                      Size {item.size} · {item.colour} · Qty {item.qty} ×{" "}
                      {formatBdtPaisa(item.unitPrice)}
                    </p>
                  </div>
                  <span className="font-black text-sm tabular-nums">
                    {formatBdtPaisa(item.lineTotal)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="space-y-1.5 border-t border-border pt-3 text-sm tabular-nums">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span>{formatBdtPaisa(order.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Delivery</span>
                <span>{formatBdtPaisa(order.deliveryCharge)}</span>
              </div>
              {order.discountTotal > 0 && (
                <div className="flex justify-between text-success">
                  <span>Discount</span>
                  <span>-{formatBdtPaisa(order.discountTotal)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-border pt-2 text-base font-black">
                <span>Grand Total (COD: {formatBdtPaisa(order.codAmount)})</span>
                <span>{formatBdtPaisa(order.grandTotal)}</span>
              </div>
            </div>
          </section>

          {/* Shipping & Campaign Source */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="border border-border bg-white p-4 space-y-1.5 text-xs">
              <h3 className="font-extrabold uppercase tracking-wider text-muted-foreground">
                Shipping Snapshot
              </h3>
              <p className="text-sm font-bold">
                {order.shippingSnapshot.recipientName}
              </p>
              <p className="font-semibold tabular-nums">
                {order.phoneNormalized}
              </p>
              <p className="text-muted-foreground">
                {order.shippingSnapshot.addressLine},{" "}
                {order.shippingSnapshot.area}, {order.shippingSnapshot.district}
              </p>
              {order.confirmationCalledAt && (
                <p className="pt-2 text-success font-semibold">
                  Call logged:{" "}
                  {new Date(order.confirmationCalledAt).toLocaleString("en-GB")}
                  {order.confirmationNote ? ` — "${order.confirmationNote}"` : ""}
                </p>
              )}
            </div>

            <div className="border border-border bg-white p-4 space-y-1.5 text-xs">
              <h3 className="font-extrabold uppercase tracking-wider text-muted-foreground">
                Payment &amp; Attribution
              </h3>
              <p>
                <strong>Method:</strong>{" "}
                {order.paymentMethod === "bkash_manual"
                  ? "bKash Manual"
                  : "Cash on Delivery"}
              </p>
              <p>
                <strong>Status:</strong> {order.paymentStatus}
              </p>
              {order.bkashTxnId && (
                <p>
                  <strong>bKash Txn ID:</strong> {order.bkashTxnId}
                </p>
              )}
              {order.campaignSource && (
                <p className="pt-1 text-muted-foreground">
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
          <section className="no-print border border-border bg-white p-5 space-y-3">
            <h2 className="text-sm font-extrabold uppercase tracking-wider">
              Status History
            </h2>
            <ol className="space-y-2.5 border-l-2 border-border pl-4 text-xs">
              {order.statusHistory.map((h) => (
                <li key={h.id}>
                  <p className="font-bold uppercase">
                    {h.fromStatus ? `${h.fromStatus} → ` : ""}
                    {h.toStatus}{" "}
                    <span className="text-muted-foreground">({h.actor})</span>
                  </p>
                  {h.note && <p className="text-muted-foreground">{h.note}</p>}
                  <p className="text-[11px] text-muted-foreground">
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
          <section className="border border-border bg-white p-5 space-y-4">
            <h2 className="text-sm font-extrabold uppercase tracking-wider border-b border-border pb-2">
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
                  <p className="mt-1 text-xs text-destructive">
                    {callForm.formState.errors.note.message}
                  </p>
                )}
              </div>

              {order.status === "pending" && (
                <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-semibold">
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
            <section className="border border-border bg-white p-5 space-y-3">
              <h2 className="text-sm font-extrabold uppercase tracking-wider border-b border-border pb-2">
                bKash Verification
              </h2>
              <p className="text-xs">
                Txn ID: <strong className="uppercase">{order.bkashTxnId}</strong>{" "}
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

          {/* Courier Booking */}
          <section className="border border-border bg-white p-5 space-y-3">
            <h2 className="text-sm font-extrabold uppercase tracking-wider border-b border-border pb-2">
              2. Courier Booking
            </h2>
            {order.trackingCode ? (
              <div className="border border-border bg-background/50 p-3 text-xs space-y-1">
                <p>
                  <strong>Provider:</strong> {order.courierProvider || "steadfast"}
                </p>
                <p>
                  <strong>Consignment ID:</strong> {order.consignmentId}
                </p>
                <p>
                  <strong>Tracking Code:</strong>{" "}
                  <span className="font-bold">{order.trackingCode}</span>
                </p>
              </div>
            ) : (
              <>
                <p className="text-xs text-muted-foreground">
                  Confirm the order first, then book courier dispatch (uses live
                  Steadfast credentials or local test mode).
                </p>
                <Button
                  type="button"
                  disabled={
                    bookingCourier ||
                    order.status !== "confirmed" ||
                    (order.needsReview && !order.confirmationCalledAt)
                  }
                  onClick={handleBookCourier}
                  className="w-full"
                >
                  {bookingCourier ? (
                    <Loader2 className="size-4 animate-spin" strokeWidth={2} />
                  ) : (
                    <Truck className="size-4" strokeWidth={1.9} />
                  )}
                  <span>Book Courier</span>
                </Button>
              </>
            )}
          </section>

          {/* Status Transition */}
          <section className="border border-border bg-white p-5 space-y-3">
            <h2 className="text-sm font-extrabold uppercase tracking-wider border-b border-border pb-2">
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

            <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-semibold">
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
