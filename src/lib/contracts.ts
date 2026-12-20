import { z } from "zod";

/**
 * Mirrored from backend/src/common/contracts.ts.
 * Keep in sync with backend DTOs and enums.
 */

export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "shipped",
  "delivered",
  "returned",
  "delivery_failed",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_METHODS = ["cod", "bkash_manual", "online"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = [
  "unpaid",
  "pending_verification",
  "paid",
  "refunded",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const DELIVERY_ZONES = ["inside_dhaka", "outside_dhaka"] as const;
export type DeliveryZone = (typeof DELIVERY_ZONES)[number];

export const ADMIN_ROLES = ["owner", "manager", "staff"] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const PRODUCT_STATUSES = ["draft", "active", "archived"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const REVIEW_STATUSES = ["pending", "approved", "rejected"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const RETURN_TYPES = ["return", "exchange"] as const;
export type ReturnType = (typeof RETURN_TYPES)[number];

export const RETURN_STATUSES = [
  "requested",
  "approved",
  "rejected",
  "received",
  "refunded",
  "exchanged",
] as const;
export type ReturnStatus = (typeof RETURN_STATUSES)[number];

export const HOMEPAGE_SECTION_KEYS = [
  "new_arrivals",
  "categories",
  "best_sellers",
  "hot_deals",
  "trust",
  "story",
  "voices",
  "gallery",
] as const;
export type HomepageSectionKey = (typeof HOMEPAGE_SECTION_KEYS)[number];

export const COURIER_PROVIDERS = ["steadfast", "pathao", "redx"] as const;
export type CourierProviderName = (typeof COURIER_PROVIDERS)[number];

export const BLOCKLIST_TYPES = [
  "phone",
  "email",
  "address_hash",
  "ip_hash",
] as const;
export type BlocklistType = (typeof BLOCKLIST_TYPES)[number];

/** Format integer paisa (৳1 = 100 paisa) into BDT display string (e.g. ৳1,290). */
export function formatBdtPaisa(paisa: number): string {
  const taka = Math.round(paisa / 100);
  return `৳${taka.toLocaleString("en-US")}`;
}

export const apiErrorSchema = z.object({
  statusCode: z.number().int(),
  message: z.string(),
  code: z.string().optional(),
});
export type ApiErrorResponse = z.infer<typeof apiErrorSchema>;

export const orderProtectionSettingsSchema = z.object({
  turnstileEnabled: z.boolean(),
  maxQtyPerVariant: z.number().int().min(1).max(50),
  maxItemsPerOrder: z.number().int().min(1).max(100),
  maxOpenPendingPerPhone: z.number().int().min(1).max(20),
  pendingAutoCancelHours: z.number().int().min(1).max(168),
  riskReviewThreshold: z.number().int().min(1).max(100),
  requireAdvanceForFlagged: z.boolean(),
});
export type OrderProtectionSettingsDto = z.infer<
  typeof orderProtectionSettingsSchema
>;

export const adminAuthResponseSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  expiresInSeconds: z.number().int().positive(),
  user: z.object({
    id: z.string().uuid(),
    name: z.string(),
    email: z.string().email(),
    role: z.enum(ADMIN_ROLES),
  }),
});
export type AdminAuthResponseDto = z.infer<typeof adminAuthResponseSchema>;

export const adminInventoryItemSchema = z.object({
  variantId: z.string().uuid(),
  productId: z.string().uuid(),
  productName: z.string(),
  productSlug: z.string(),
  sku: z.string(),
  size: z.string(),
  colour: z.string(),
  stockQty: z.number().int(),
  lowStockThreshold: z.number().int(),
  updatedAt: z.string(),
});
export type AdminInventoryItemDto = z.infer<typeof adminInventoryItemSchema>;

export const COUPON_TYPES = ["percent", "fixed", "free_delivery"] as const;
export type CouponType = (typeof COUPON_TYPES)[number];

export const adminDashboardSnapshotSchema = z.object({
  sales: z.object({
    today: z.object({
      orderCount: z.number().int(),
      grandTotalPaisa: z.number().int(),
    }),
    last7Days: z.object({
      orderCount: z.number().int(),
      grandTotalPaisa: z.number().int(),
    }),
    last30Days: z.object({
      orderCount: z.number().int(),
      grandTotalPaisa: z.number().int(),
    }),
  }),
  ordersByStatus: z.array(
    z.object({
      status: z.enum(ORDER_STATUSES),
      count: z.number().int(),
    }),
  ),
  needsReviewCount: z.number().int(),
  lowStockCount: z.number().int(),
});
export type AdminDashboardSnapshotDto = z.infer<
  typeof adminDashboardSnapshotSchema
>;

export const adminBlocklistItemSchema = z.object({
  id: z.string().uuid(),
  type: z.enum(BLOCKLIST_TYPES),
  value: z.string(),
  reason: z.string().nullable(),
  expiresAt: z.string().nullable(),
  createdAt: z.string(),
});
export type AdminBlocklistItemDto = z.infer<typeof adminBlocklistItemSchema>;
