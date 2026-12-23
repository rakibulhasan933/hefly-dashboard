"use client";

import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Clock,
  FileText,
  PackageCheck,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Truck,
  XCircle,
} from "lucide-react";
import type {
  OrderRiskLevel,
  OrderStatus,
  PaymentStatus,
} from "@/lib/contracts";
import { cn } from "@/lib/utils";

const ORDER_STATUS_CONFIG: Record<
  OrderStatus,
  { label: string; classes: string; Icon: typeof Clock }
> = {
  pending: {
    label: "Pending",
    classes: "bg-amber-50 text-amber-700 border-amber-200",
    Icon: Clock,
  },
  confirmed: {
    label: "Confirmed",
    classes: "bg-blue-50 text-blue-700 border-blue-200",
    Icon: CheckCircle2,
  },
  shipped: {
    label: "In Courier",
    classes: "bg-violet-50 text-violet-700 border-violet-200",
    Icon: Truck,
  },
  delivered: {
    label: "Delivered",
    classes: "bg-emerald-50 text-emerald-700 border-emerald-200",
    Icon: PackageCheck,
  },
  returned: {
    label: "Returned",
    classes: "bg-rose-50 text-rose-700 border-rose-200",
    Icon: RotateCcw,
  },
  delivery_failed: {
    label: "Delivery Failed",
    classes: "bg-rose-50 text-rose-700 border-rose-200",
    Icon: AlertTriangle,
  },
  cancelled: {
    label: "Cancelled",
    classes: "bg-rose-50 text-rose-700 border-rose-200",
    Icon: XCircle,
  },
};

export function OrderStatusPill({
  status,
  className,
}: {
  status: OrderStatus;
  className?: string;
}) {
  const cfg = ORDER_STATUS_CONFIG[status] ?? {
    label: status,
    classes: "bg-slate-100 text-slate-700 border-slate-200",
    Icon: Clock,
  };
  const Icon = cfg.Icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap",
        cfg.classes,
        className,
      )}
    >
      <Icon className="size-3 shrink-0" strokeWidth={2} />
      <span>{cfg.label}</span>
    </span>
  );
}

const PAYMENT_STATUS_CONFIG: Record<
  PaymentStatus,
  { label: string; classes: string; Icon: typeof CheckCircle2 }
> = {
  paid: {
    label: "Paid",
    classes: "bg-emerald-50 text-emerald-700 border-emerald-200",
    Icon: CheckCircle2,
  },
  pending_verification: {
    label: "Pending Verify",
    classes: "bg-amber-50 text-amber-700 border-amber-200",
    Icon: Clock,
  },
  unpaid: {
    label: "Unpaid",
    classes: "bg-slate-100 text-slate-700 border-slate-200",
    Icon: Clock,
  },
  refunded: {
    label: "Refunded",
    classes: "bg-rose-50 text-rose-700 border-rose-200",
    Icon: RotateCcw,
  },
};

export function PaymentStatusPill({
  status,
  className,
}: {
  status: PaymentStatus;
  className?: string;
}) {
  const cfg = PAYMENT_STATUS_CONFIG[status] ?? {
    label: status,
    classes: "bg-slate-100 text-slate-700 border-slate-200",
    Icon: Clock,
  };
  const Icon = cfg.Icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap",
        cfg.classes,
        className,
      )}
    >
      <Icon className="size-3 shrink-0" strokeWidth={2} />
      <span>{cfg.label}</span>
    </span>
  );
}

export function deriveRiskLevel(score: number): OrderRiskLevel {
  if (score >= 60) return "HIGH";
  if (score >= 30) return "MEDIUM";
  return "LOW";
}

export function RiskScorePill({
  score,
  level,
  needsReview,
  className,
}: {
  score: number;
  level?: OrderRiskLevel;
  needsReview?: boolean;
  className?: string;
}) {
  const resolvedLevel =
    level ?? (needsReview && score < 60 ? "HIGH" : deriveRiskLevel(score));

  if (resolvedLevel === "HIGH") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 whitespace-nowrap tabular-nums",
          className,
        )}
      >
        <ShieldAlert className="size-3 shrink-0" strokeWidth={2} />
        <span>High Risk ({score})</span>
      </span>
    );
  }

  if (resolvedLevel === "MEDIUM") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 whitespace-nowrap tabular-nums",
          className,
        )}
      >
        <AlertTriangle className="size-3 shrink-0" strokeWidth={2} />
        <span>Medium ({score})</span>
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 whitespace-nowrap tabular-nums",
        className,
      )}
    >
      <ShieldCheck className="size-3 shrink-0" strokeWidth={2} />
      <span>Low ({score})</span>
    </span>
  );
}

export function EntityStatusPill({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const normalized = status.toLowerCase();
  let classes = "bg-slate-100 text-slate-700 border-slate-200";
  let Icon = FileText;

  if (
    normalized === "active" ||
    normalized === "approved" ||
    normalized === "delivered" ||
    normalized === "exchanged" ||
    normalized === "received" ||
    normalized === "sent"
  ) {
    classes = "bg-emerald-50 text-emerald-700 border-emerald-200";
    Icon = CheckCircle2;
  } else if (
    normalized === "pending" ||
    normalized === "requested" ||
    normalized === "draft" ||
    normalized === "paused"
  ) {
    classes = "bg-amber-50 text-amber-700 border-amber-200";
    Icon = Clock;
  } else if (
    normalized === "rejected" ||
    normalized === "cancelled" ||
    normalized === "failed"
  ) {
    classes = "bg-rose-50 text-rose-700 border-rose-200";
    Icon = XCircle;
  } else if (normalized === "archived" || normalized === "hidden") {
    classes = "bg-slate-100 text-slate-600 border-slate-200";
    Icon = Archive;
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize whitespace-nowrap",
        classes,
        className,
      )}
    >
      <Icon className="size-3 shrink-0" strokeWidth={2} />
      <span>{status.replace(/_/g, " ")}</span>
    </span>
  );
}
