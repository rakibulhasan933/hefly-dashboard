"use client";

import type { OrderStatus } from "@/lib/contracts";

export interface CodReconciliationPdfRow {
  orderNumber: string;
  trackingCode: string | null;
  customerName: string;
  city: string;
  codAmountPaisa: number;
  deliveryChargeTaka: number;
  codFeePct: number;
  netPayablePaisa: number;
  actualPayoutPaisa: number | null;
  variancePaisa: number;
  orderStatus: OrderStatus;
}

export function getShopOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_SHOP_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin.replace(/3001$/, "3002");
  }
  return "https://hefly.shop";
}

export function formatLastSaleLabel(daysSinceLastSale: number | null): string {
  if (daysSinceLastSale === null) return "Never";
  if (daysSinceLastSale <= 0) return "Today";
  if (daysSinceLastSale === 1) return "Yesterday";
  return `${daysSinceLastSale}d ago`;
}

export function formatVariantSizeColour(size: string, colour: string): string {
  const s = size.trim();
  const c = colour.trim();
  if (s && c) return `${s} / ${c}`;
  return s || c || "Standard";
}

export function normalizeDeliveryZoneLabel(
  deliveryZone?: string | null,
  district?: string | null,
): "Inside Dhaka" | "Outside Dhaka" {
  if (deliveryZone === "inside_dhaka") return "Inside Dhaka";
  if (deliveryZone === "outside_dhaka") return "Outside Dhaka";
  const norm = (district ?? "").trim().toLowerCase();
  return norm === "inside dhaka" || norm === "dhaka" || norm === "dhaka city"
    ? "Inside Dhaka"
    : "Outside Dhaka";
}
