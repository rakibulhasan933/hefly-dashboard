"use client";

import * as React from "react";
import { Loader2, Truck } from "lucide-react";
import { toast } from "sonner";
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
import type {
  AdminOrderDetailDto,
  AdminOrderRowDto,
  CourierAssignProvider,
} from "@/lib/contracts";

const COURIER_OPTIONS: Array<{
  value: CourierAssignProvider;
  label: string;
}> = [
  { value: "steadfast_api", label: "Steadfast (Auto API)" },
  { value: "steadfast_manual", label: "Steadfast (Manual)" },
  { value: "pathao", label: "Pathao" },
  { value: "redx", label: "RedX" },
  { value: "paperfly", label: "Paperfly" },
  { value: "sundarban", label: "Sundarban" },
  { value: "manual", label: "Other (Manual)" },
];

function inferInitialProvider(order: AdminOrderRowDto): CourierAssignProvider {
  const raw = (order.courierProvider || "").trim().toLowerCase();
  if (raw === "steadfast" || raw === "steadfast_api") return "steadfast_api";
  if (raw === "steadfast_manual") return "steadfast_manual";
  if (raw === "pathao") return "pathao";
  if (raw === "redx") return "redx";
  if (raw === "paperfly") return "paperfly";
  if (raw === "sundarban") return "sundarban";
  if (raw === "manual") return "manual";
  return "steadfast_api";
}

function CourierAssignForm({
  order,
  onClose,
  onSuccess,
}: {
  order: AdminOrderRowDto;
  onClose: () => void;
  onSuccess: (updated: AdminOrderDetailDto) => void;
}) {
  const initProvider = inferInitialProvider(order);
  const [provider, setProvider] =
    React.useState<CourierAssignProvider>(initProvider);
  const [customName, setCustomName] = React.useState(
    initProvider === "manual" ? order.courierName || "" : "",
  );
  const [trackingCode, setTrackingCode] = React.useState(
    order.courierTrackingCode || order.trackingCode || "",
  );
  const [note, setNote] = React.useState(order.courierNote || "");
  const [markAsShipped, setMarkAsShipped] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);

  const isAutoApi = provider === "steadfast_api";
  const isOtherManual = provider === "manual";
  const isDisabledBlocked = order.needsReview && !order.confirmationCalledAt;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isOtherManual && customName.trim().length < 2) {
      toast.error("Please enter the custom courier name.");
      return;
    }

    setSubmitting(true);
    try {
      const updated = await adminApiFetch<AdminOrderDetailDto>(
        `/orders/${order.id}/courier`,
        {
          method: "PATCH",
          body: JSON.stringify({
            courierProvider: provider,
            courierName: isOtherManual ? customName.trim() : undefined,
            trackingCode: !isAutoApi
              ? trackingCode.trim() || undefined
              : undefined,
            note: note.trim() || undefined,
            markAsShipped,
          }),
        },
      );
      toast.success(
        isAutoApi
          ? `Sent ${order.orderNumber} via Steadfast API.`
          : `Saved ${updated.courierName || "Manual"} courier for ${order.orderNumber}.`,
      );
      onClose();
      onSuccess(updated);
    } catch (err) {
      const msg =
        err instanceof AdminApiError
          ? err.message
          : "Could not assign courier.";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {isDisabledBlocked && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
          This flagged order requires a logged confirmation call before courier
          dispatch.
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label>Select Courier</Label>
          <Select
            value={provider}
            onValueChange={(val) =>
              setProvider((val as CourierAssignProvider) || "steadfast_api")
            }
          >
            <SelectTrigger className="mt-1.5 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {COURIER_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {isOtherManual && (
          <div>
            <Label htmlFor="cr-custom-name">Courier Name *</Label>
            <Input
              id="cr-custom-name"
              required
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="e.g. SA Paribahan, eCourier"
              className="mt-1.5"
            />
          </div>
        )}

        {isAutoApi ? (
          <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/70 p-3 text-xs text-indigo-800">
            Creates a consignment automatically via Steadfast API (or local mock
            mode if API keys are unset) and saves the tracking code.
          </div>
        ) : (
          <div>
            <Label htmlFor="cr-tracking">
              Tracking / Consignment ID (Optional)
            </Label>
            <Input
              id="cr-tracking"
              value={trackingCode}
              onChange={(e) => setTrackingCode(e.target.value)}
              placeholder="e.g. PTH-987654 or RDX-12345"
              className="mt-1.5"
            />
          </div>
        )}

        <div>
          <Label htmlFor="cr-note">Courier Note (Optional)</Label>
          <Textarea
            id="cr-note"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Pickup branch, rider note, or dispatch details..."
            className="mt-1.5"
          />
        </div>

        <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
          <Checkbox
            checked={markAsShipped}
            onCheckedChange={(c) => setMarkAsShipped(Boolean(c))}
          />
          <span>Mark order as Shipped / Dispatched</span>
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting || isDisabledBlocked}>
            {submitting && (
              <Loader2 className="size-4 animate-spin" strokeWidth={2} />
            )}
            <span>
              {isAutoApi
                ? "Send via Steadfast API"
                : "Save & Dispatch Manual Courier"}
            </span>
          </Button>
        </div>
      </form>
    </>
  );
}

export function CourierAssignModal({
  order,
  open,
  onOpenChange,
  onSuccess,
}: {
  order: AdminOrderRowDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (updated: AdminOrderDetailDto) => void;
}) {
  if (!order) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
            <span className="inline-flex size-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
              <Truck className="size-4" strokeWidth={2} />
            </span>
            <span>Courier Integration — {order.orderNumber}</span>
          </DialogTitle>
        </DialogHeader>

        {open && (
          <CourierAssignForm
            key={order.id}
            order={order}
            onClose={() => onOpenChange(false)}
            onSuccess={onSuccess}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
