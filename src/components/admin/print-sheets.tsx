"use client";

import * as React from "react";
import JsBarcode from "jsbarcode";
import QRCode from "qrcode";
import {
  formatBdtPaisa,
  type AdminAiDigestDto,
  type AdminAiInventoryBriefDto,
  type AdminAiMonthlyAnalysisDto,
  type AdminAiReportAskDto,
  type AdminExchangeNoteDto,
  type AdminInventoryValuationDto,
  type AdminMonthlyReportDto,
  type AdminOrderDetailDto,
  type AdminPickListResponseDto,
  type AdminPurchaseOrderDto,
  type AdminRefundVoucherDto,
  type AdminSettingsPayload,
} from "@/lib/contracts";
import {
  formatLastSaleLabel,
  formatVariantSizeColour,
  getShopOrigin,
  normalizeDeliveryZoneLabel,
  type CodReconciliationPdfRow,
} from "@/lib/pdf-fulfillment";
import { cn } from "@/lib/utils";

function formatDhakaDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Dhaka",
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function getSafeAdminLogoUrl(
  settings?: AdminSettingsPayload | null,
  monochrome = false,
): string {
  const fallback = monochrome ? "/brand/logo-black.svg" : "/brand/logo-navy.svg";
  if (monochrome) return fallback;
  const raw = settings?.brand?.headerLogoUrl?.trim();
  if (!raw) return fallback;
  if (raw.startsWith("/")) return raw;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:") return parsed.toString();
  } catch {
    // Fallback to static hefly-web-kit asset
  }
  return fallback;
}

export type PrintPageMode = "thermal" | "a4" | "a4-landscape" | "a5";

export function useDynamicPrint() {
  const triggerPrint = React.useCallback((mode: PrintPageMode) => {
    const styleId = "hefly-dynamic-page-css";
    let el = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement("style");
      el.id = styleId;
      document.head.appendChild(el);
    }

    if (mode === "thermal") {
      el.textContent = `@media print { @page { size: 4in 6in; margin: 0; } html, body { background: #ffffff !important; color: #000000 !important; } }`;
    } else if (mode === "a5") {
      el.textContent = `@media print { @page { size: A5 portrait; margin: 0; } html, body { background: #ffffff !important; color: #0f172a !important; } }`;
    } else if (mode === "a4-landscape") {
      el.textContent = `@media print { @page { size: A4 landscape; margin: 0; } html, body { background: #ffffff !important; color: #0f172a !important; } }`;
    } else {
      el.textContent = `@media print { @page { size: A4 portrait; margin: 0; } html, body { background: #ffffff !important; color: #0f172a !important; } }`;
    }

    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        window.print();
      }, 120);
    });
  }, []);

  return { triggerPrint };
}

export function PrintPdfHelperNote({ className }: { className?: string }) {
  return (
    <p
      className={cn(
        "rounded-lg border border-indigo-200/70 bg-indigo-50/70 px-3 py-1.5 text-[11px] font-medium text-indigo-900",
        className,
      )}
    >
      Tip: In Print dialog choose &lsquo;Save as PDF&rsquo;, set Margins: None,
      turn Headers &amp; footers OFF, and Background graphics ON for full
      colors.
    </p>
  );
}

function BarcodeCanvas({
  value,
  height = 34,
}: {
  value: string;
  height?: number;
}) {
  const svgRef = React.useRef<SVGSVGElement | null>(null);

  React.useEffect(() => {
    const el = svgRef.current;
    if (!el || !value) return;
    try {
      JsBarcode(el, value, {
        format: "CODE128",
        width: 1.4,
        height,
        displayValue: true,
        fontSize: 10,
        margin: 2,
        background: "#ffffff",
        lineColor: "#000000",
      });
    } catch {
      // Ignore invalid barcode characters
    }
  }, [value, height]);

  return <svg ref={svgRef} className="max-w-full" />;
}

function QrImage({ value, size = 64 }: { value: string; size?: number }) {
  const [src, setSrc] = React.useState<string>("");

  React.useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, { width: size * 2, margin: 1 })
      .then((url) => {
        if (active) setSrc(url);
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!src) return null;
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={src}
      alt="Track order QR code"
      style={{ width: `${size}px`, height: `${size}px` }}
      className="rounded-md border border-slate-300 bg-white p-0.5"
    />
  );
}

function ExecPrintHeader({
  title,
  subtitlePill,
  refLabel,
  refValue,
  timestampIso,
  settings,
  compact = false,
}: {
  title: string;
  subtitlePill: string;
  refLabel?: string;
  refValue?: string;
  timestampIso?: string;
  settings?: AdminSettingsPayload | null;
  compact?: boolean;
}) {
  const brandName =
    settings?.brand?.siteName || settings?.shop_contact?.brandName || "HeFly";
  const hotline = settings?.shop_contact?.hotline || "+8809612-345678";
  const email = settings?.shop_contact?.email || "support@hefly.shop";
  const logoSrc = getSafeAdminLogoUrl(settings, false);

  return (
    <div className="overflow-hidden border-b-[3px] border-[#CDE3FE] bg-white">
      <div className="h-[5pt] w-full bg-[#1E3A5F]" />
      <div
        className={cn(
          "flex items-start justify-between gap-4",
          compact ? "px-4 py-2.5" : "px-5 py-3.5",
        )}
      >
        <div className="space-y-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={logoSrc}
            alt={brandName}
            className={cn("w-auto object-contain", compact ? "h-5" : "h-6")}
            onError={(e) => {
              if (!e.currentTarget.src.endsWith("/brand/logo-navy.svg")) {
                e.currentTarget.src = "/brand/logo-navy.svg";
              }
            }}
          />
          <p className="text-[9.5px] font-medium text-slate-500">
            {hotline} · {email}
          </p>
        </div>

        <div className="text-right">
          <h1
            className={cn(
              "font-black uppercase tracking-tight text-[#1E3A5F]",
              compact ? "text-xs" : "text-sm",
            )}
          >
            {title}
          </h1>
          <div className="mt-1 flex flex-wrap items-center justify-end gap-2">
            <span className="inline-block rounded-full border border-[#1E3A5F]/20 bg-[#E8F1FD] px-2.5 py-0.5 text-[8.5pt] font-extrabold uppercase tracking-wider text-[#1E3A5F]">
              {subtitlePill}
            </span>
            {(refLabel || refValue) && (
              <span className="text-[8.5pt] font-bold text-slate-700 tabular-nums">
                {refLabel ? `${refLabel}: ` : ""}
                {refValue}
              </span>
            )}
          </div>
          {timestampIso && (
            <p className="mt-0.5 text-[8pt] text-slate-500">
              {formatDhakaDateTime(timestampIso)} (Asia/Dhaka)
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function ExecKpiCard({
  label,
  value,
  hint,
  tone = "navy",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "navy" | "slate" | "emerald" | "rose" | "amber";
}) {
  const toneClass =
    tone === "emerald"
      ? "border-emerald-200 border-t-emerald-600 bg-emerald-50/70 text-emerald-900"
      : tone === "rose"
        ? "border-rose-200 border-t-rose-600 bg-rose-50/70 text-rose-900"
        : tone === "amber"
          ? "border-amber-200 border-t-amber-600 bg-amber-50/70 text-amber-900"
          : tone === "slate"
            ? "border-slate-200 border-t-slate-600 bg-slate-50 text-slate-900"
            : "border-[#1E3A5F]/15 border-t-[#1E3A5F] bg-[#F0F7FF] text-[#1E3A5F]";

  return (
    <div className={cn("rounded-lg border border-t-[3px] p-2.5", toneClass)}>
      <p className="text-[8pt] font-bold uppercase tracking-wider text-slate-500">
        {label}
      </p>
      <p className="mt-0.5 text-[11pt] font-black tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-[8pt] text-slate-500">{hint}</p>}
    </div>
  );
}

function ExecPrintFooter({
  settings,
  policyNote = "Confidential Internal Report",
  pageNumber = 1,
  totalPages = 1,
}: {
  settings?: AdminSettingsPayload | null;
  policyNote?: string;
  pageNumber?: number;
  totalPages?: number;
}) {
  const brandName =
    settings?.brand?.siteName || settings?.shop_contact?.brandName || "HeFly";
  const hotline = settings?.shop_contact?.hotline || "+8809612-345678";
  const email = settings?.shop_contact?.email || "support@hefly.shop";

  return (
    <div className="exec-avoid-break mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2 text-[8.5pt] text-slate-500">
      <span>
        <strong className="text-[#1E3A5F]">{brandName}</strong> · {hotline} ·{" "}
        {email}
      </span>
      <span>{policyNote} · Asia/Dhaka</span>
      <span className="font-bold text-[#1E3A5F] tabular-nums">
        Page {pageNumber} of {totalPages}
      </span>
    </div>
  );
}

function AskAiPrintNoteBlock({ note }: { note?: AdminAiReportAskDto | null }) {
  if (!note) return null;
  return (
    <div className="exec-avoid-break rounded-xl border border-[#2563EB]/30 bg-[#F0F7FF] p-3 text-[8.5pt] space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="font-black uppercase tracking-wider text-[#1E3A5F]">
          AI Analysis Note
        </span>
        <span className="rounded-full border border-[#1E3A5F]/20 bg-white px-2 py-0.5 text-[7.5pt] font-bold text-[#1E3A5F]">
          {note.aiPowered
            ? "AI Insight · Review before acting"
            : "Rule-Based Fallback"}
        </span>
      </div>
      <p className="font-bold text-slate-800">Q: {note.question}</p>
      <p className="text-slate-700 leading-relaxed">{note.answer}</p>
    </div>
  );
}

/**
 * 1. 4x6 Thermal Shipping Label(s) Print Sheet (Monochrome ink-saving POS format)
 */
export function ThermalLabelPrintSheet({
  orders,
  settings,
}: {
  orders: AdminOrderDetailDto[];
  settings?: AdminSettingsPayload | null;
}) {
  const brandName =
    settings?.brand?.siteName || settings?.shop_contact?.brandName || "HeFly";
  const hotline = settings?.shop_contact?.hotline || "+8809612-345678";
  const returnAddr =
    settings?.shop_contact?.address || "Banani, Dhaka 1213, Bangladesh";
  const shopOrigin = getShopOrigin();

  if (orders.length === 0) return null;

  return (
    <div className="hidden print:block bg-white text-black">
      {orders.map((order, idx) => {
        const tracking =
          order.courierTrackingCode || order.trackingCode || order.orderNumber;
        const courierName =
          order.courierName ||
          (order.courierProvider === "steadfast"
            ? "Steadfast"
            : order.courierProvider) ||
          "Pending Courier";
        const isPaid = order.codAmount <= 0 || order.paymentStatus === "paid";
        const totalPcs = order.items.reduce((acc, it) => acc + it.qty, 0);
        const zoneLabel = normalizeDeliveryZoneLabel(
          order.deliveryZone,
          order.shippingSnapshot.district,
        );

        return (
          <div
            key={order.id}
            style={{
              width: "4in",
              height: "6in",
              padding: "0.12in",
              pageBreakAfter: idx < orders.length - 1 ? "always" : "auto",
              breakAfter: idx < orders.length - 1 ? "page" : "auto",
            }}
            className="mx-auto flex flex-col justify-between bg-white text-black"
          >
            <div className="flex h-full flex-col justify-between border-2 border-black p-2.5">
              <div className="space-y-2">
                {/* Monochrome Header */}
                <div className="flex items-center justify-between border-b-2 border-black pb-1.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/brand/logo-black.svg"
                    alt={brandName}
                    className="h-5 w-auto object-contain"
                  />
                  <div className="text-right">
                    <p className="text-sm font-black leading-none tabular-nums">
                      {order.orderNumber}
                    </p>
                    <p className="mt-0.5 text-[8pt] text-neutral-600">
                      {formatDhakaDateTime(order.createdAt)}
                    </p>
                  </div>
                </div>

                {/* Inverted COD / PAID Box */}
                <div
                  className={cn(
                    "border-2 border-black px-2 py-1.5 text-center text-xs font-black uppercase tracking-wide tabular-nums",
                    isPaid ? "bg-neutral-100 text-black" : "bg-black text-white",
                  )}
                >
                  {isPaid
                    ? `PAID / PREPAID (${formatBdtPaisa(order.grandTotal)})`
                    : `COD: ${formatBdtPaisa(order.codAmount)}`}
                </div>

                {/* Recipient (Zero internal risk tags!) */}
                <div className="space-y-0.5 border border-black p-2 text-[9pt]">
                  <div className="flex items-center justify-between text-[8pt] font-extrabold uppercase text-neutral-700">
                    <span>Deliver To</span>
                    <span className="border border-black px-1 text-[7.5pt] font-black text-black">
                      {zoneLabel.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-xs font-black">
                    {order.shippingSnapshot.recipientName}
                  </p>
                  <p className="font-bold tabular-nums">
                    {order.phoneNormalized}
                  </p>
                  <p className="text-[8.5pt] leading-snug">
                    {order.shippingSnapshot.addressLine}
                    {order.shippingSnapshot.area
                      ? `, ${order.shippingSnapshot.area}`
                      : ""}
                    {" · "}
                    {zoneLabel}
                  </p>
                </div>

                {/* Courier + Barcode + QR */}
                <div className="space-y-1.5 border border-neutral-600 p-2">
                  <div className="flex items-center justify-between text-[8.5pt] font-bold">
                    <span>Courier: {courierName}</span>
                    {order.consignmentId && (
                      <span className="tabular-nums">
                        CID: {order.consignmentId}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1 overflow-hidden">
                      <BarcodeCanvas value={tracking} height={32} />
                    </div>
                    <QrImage
                      value={`${shopOrigin}/track-order?order=${encodeURIComponent(order.orderNumber)}`}
                      size={52}
                    />
                  </div>
                </div>

                {/* Items */}
                <div className="space-y-0.5 text-[8.5pt]">
                  <p className="font-extrabold uppercase text-neutral-700">
                    Items ({totalPcs} pcs)
                  </p>
                  {order.items.slice(0, 4).map((it) => (
                    <p key={it.id} className="truncate">
                      {it.qty}× {it.nameSnapshot} (
                      {formatVariantSizeColour(it.size, it.colour)})
                      {it.sku ? ` [${it.sku}]` : ""}
                    </p>
                  ))}
                  {order.items.length > 4 && (
                    <p className="font-bold">
                      + {order.items.length - 4} more item(s)
                    </p>
                  )}
                </div>
              </div>

              {/* Return Hotline Strip */}
              <div className="mt-2 border-t border-black pt-1.5 text-[8pt] text-neutral-800">
                <p className="font-bold text-black">
                  Return To: {brandName} · Hotline: {hotline}
                </p>
                <p className="truncate">{returnAddr}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * 2. Admin Packing Slip / Dispatch Copy Print Sheet (Portrait A4 / A5 / 2-up / 4-up)
 * Includes internal VIP / Return Risk note when includeInternalNote = true.
 */
export function PackingSlipPrintSheet({
  orders,
  layout,
  settings,
  includeInternalNote = true,
}: {
  orders: AdminOrderDetailDto[];
  layout: "1-up" | "a5" | "2-up" | "4-up";
  settings?: AdminSettingsPayload | null;
  includeInternalNote?: boolean;
}) {
  const brandName =
    settings?.brand?.siteName || settings?.shop_contact?.brandName || "HeFly";
  const hotline = settings?.shop_contact?.hotline || "+8809612-345678";
  const shopOrigin = getShopOrigin();

  if (orders.length === 0) return null;

  if (layout === "1-up" || layout === "a5") {
    const compact = layout === "a5";
    return (
      <div className="hidden print:block bg-white text-slate-900">
        {orders.map((order, idx) => {
          const zoneLabel = normalizeDeliveryZoneLabel(
            order.deliveryZone,
            order.shippingSnapshot.district,
          );
          const totalPcs = order.items.reduce((s, it) => s + it.qty, 0);
          const hist = order.customerHistory;
          const histBadgeClass =
            hist?.badge === "repeat_vip"
              ? "border-emerald-300 bg-emerald-100 text-emerald-900"
              : hist?.badge === "high_return_risk"
                ? "border-rose-300 bg-rose-100 text-rose-900"
                : hist?.badge === "verify_call"
                  ? "border-amber-300 bg-amber-100 text-amber-900"
                  : "border-slate-300 bg-slate-100 text-slate-800";

          return (
            <div
              key={order.id}
              style={{
                padding: compact ? "7mm 9mm" : "10mm 12mm",
                pageBreakAfter: idx < orders.length - 1 ? "always" : "auto",
                breakAfter: idx < orders.length - 1 ? "page" : "auto",
              }}
              className="bg-white"
            >
              <div
                className={cn(
                  "overflow-hidden rounded-xl border border-slate-200 bg-white",
                  compact ? "text-[8.5pt]" : "text-[9pt]",
                )}
              >
                <ExecPrintHeader
                  title="PACKING SLIP & DISPATCH INVOICE"
                  subtitlePill={zoneLabel}
                  refLabel="Order"
                  refValue={order.orderNumber}
                  timestampIso={order.createdAt}
                  settings={settings}
                  compact={compact}
                />

                <div className={cn("space-y-3.5", compact ? "p-3.5" : "p-5")}>
                  {includeInternalNote && hist && (
                    <div className="exec-avoid-break rounded-xl border border-dashed border-amber-400 bg-amber-50/70 p-2.5 text-[8.5pt]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-black uppercase tracking-wider text-amber-900">
                          Internal Copy — Hide Note Before Boxing
                        </span>
                        <span
                          className={cn(
                            "rounded-full border px-2 py-0.5 text-[8pt] font-extrabold",
                            histBadgeClass,
                          )}
                        >
                          {hist.badgeLabel} ({hist.deliveredCount} Del ·{" "}
                          {hist.returnedCount} Ret · {hist.cancelledCount} Can)
                        </span>
                      </div>
                      <p className="mt-1 text-slate-700">{hist.internalNote}</p>
                    </div>
                  )}

                  <div className="exec-avoid-break grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <div className="space-y-0.5">
                      <p className="text-[8.5pt] font-extrabold uppercase tracking-wider text-[#1E3A5F]">
                        Customer &amp; Shipping
                      </p>
                      <p className="text-sm font-bold text-slate-900">
                        {order.shippingSnapshot.recipientName}
                      </p>
                      <p className="font-semibold tabular-nums">
                        {order.phoneNormalized}
                      </p>
                      <p className="text-slate-600">
                        {order.shippingSnapshot.addressLine}
                        {order.shippingSnapshot.area
                          ? `, ${order.shippingSnapshot.area}`
                          : ""}
                      </p>
                      <p className="font-bold text-[#1E3A5F]">{zoneLabel}</p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-[8.5pt] font-extrabold uppercase tracking-wider text-[#1E3A5F]">
                        Dispatch &amp; Payment
                      </p>
                      <p>
                        <strong>Method:</strong>{" "}
                        {order.paymentMethod === "bkash_manual"
                          ? "bKash Manual"
                          : "Cash on Delivery"}
                      </p>
                      <p>
                        <strong>Collection:</strong>{" "}
                        {order.codAmount > 0 ? (
                          <span className="font-extrabold text-amber-800">
                            COD Due {formatBdtPaisa(order.codAmount)}
                          </span>
                        ) : (
                          <span className="font-extrabold text-emerald-700">
                            PAID
                          </span>
                        )}
                      </p>
                      {(order.courierName || order.courierProvider) && (
                        <p>
                          <strong>Courier:</strong>{" "}
                          {order.courierName || order.courierProvider}
                          {(order.courierTrackingCode || order.trackingCode) &&
                            ` · ${order.courierTrackingCode || order.trackingCode}`}
                        </p>
                      )}
                      <p>
                        <strong>Source:</strong>{" "}
                        <span className="uppercase">{order.orderSource}</span>
                      </p>
                    </div>
                  </div>

                  <table className="exec-table text-left text-[8.5pt]">
                    <colgroup>
                      <col style={{ width: "34%" }} />
                      <col style={{ width: "20%" }} />
                      <col style={{ width: "16%" }} />
                      <col style={{ width: "8%" }} />
                      <col style={{ width: "14%" }} />
                      <col style={{ width: "8%" }} />
                    </colgroup>
                    <thead>
                      <tr className="bg-[#1E3A5F] text-[8.5pt] font-bold uppercase tracking-wider text-white">
                        <th className="px-2 py-2">Product Name</th>
                        <th className="px-2 py-2">Size / Color</th>
                        <th className="px-2 py-2">SKU</th>
                        <th className="px-2 py-2 text-center">Qty</th>
                        <th className="px-2 py-2 text-right">Total</th>
                        <th className="px-2 py-2 text-center">Check</th>
                      </tr>
                    </thead>
                    <tbody>
                      {order.items.map((item) => (
                        <tr
                          key={item.id}
                          className="border-b border-slate-200 odd:bg-white even:bg-[#F4F7FC]"
                        >
                          <td className="px-2 py-2 font-bold text-slate-900">
                            {item.nameSnapshot}
                          </td>
                          <td className="px-2 py-2 text-slate-700">
                            {formatVariantSizeColour(item.size, item.colour)}
                          </td>
                          <td className="px-2 py-2 font-mono text-[8pt] text-slate-500">
                            {item.sku || "—"}
                          </td>
                          <td className="px-2 py-2 text-center font-semibold tabular-nums">
                            {item.qty}
                          </td>
                          <td className="px-2 py-2 text-right font-bold tabular-nums">
                            {formatBdtPaisa(item.lineTotal)}
                          </td>
                          <td className="px-2 py-2 text-center font-bold">☐</td>
                        </tr>
                      ))}
                      <tr className="border-t-2 border-[#2563EB] bg-[#E8F1FD] font-extrabold text-[#1E3A5F]">
                        <td className="px-2 py-2" colSpan={3}>
                          Items Total ({totalPcs} pcs)
                        </td>
                        <td className="px-2 py-2 text-center tabular-nums">
                          {totalPcs}
                        </td>
                        <td className="px-2 py-2 text-right tabular-nums">
                          {formatBdtPaisa(order.subtotal)}
                        </td>
                        <td />
                      </tr>
                    </tbody>
                  </table>

                  <div className="exec-avoid-break flex items-start justify-between gap-4">
                    <div className="flex items-center gap-2.5">
                      <QrImage
                        value={`${shopOrigin}/track-order?order=${encodeURIComponent(order.orderNumber)}`}
                        size={compact ? 44 : 52}
                      />
                      <div className="text-[8.5pt] text-slate-600">
                        <p className="font-bold text-[#1E3A5F]">
                          7 Days Exchange Policy
                        </p>
                        <p>Unused with original tags. Hotline: {hotline}</p>
                      </div>
                    </div>
                    <div className="w-56 space-y-1 rounded-lg border border-slate-200 bg-[#F4F7FC] p-2.5 tabular-nums">
                      <div className="flex justify-between text-slate-700">
                        <span>Subtotal</span>
                        <span>{formatBdtPaisa(order.subtotal)}</span>
                      </div>
                      <div className="flex justify-between text-slate-700">
                        <span>Delivery ({zoneLabel})</span>
                        <span>{formatBdtPaisa(order.deliveryCharge)}</span>
                      </div>
                      {order.discountTotal > 0 && (
                        <div className="flex justify-between text-emerald-700">
                          <span>Discount</span>
                          <span>-{formatBdtPaisa(order.discountTotal)}</span>
                        </div>
                      )}
                      <div className="flex justify-between rounded bg-[#E8F1FD] px-2 py-1 text-xs font-black text-[#1E3A5F]">
                        <span>Grand Total</span>
                        <span>{formatBdtPaisa(order.grandTotal)}</span>
                      </div>
                    </div>
                  </div>

                  <ExecPrintFooter
                    settings={settings}
                    policyNote="7 Days Exchange Policy"
                    pageNumber={idx + 1}
                    totalPages={orders.length}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  // 2-up or 4-up A4 grid with dashed cut guides
  const perPage = layout === "2-up" ? 2 : 4;
  const pages: AdminOrderDetailDto[][] = [];
  for (let i = 0; i < orders.length; i += perPage) {
    pages.push(orders.slice(i, i + perPage));
  }

  return (
    <div className="hidden print:block bg-white text-slate-900">
      {pages.map((chunk, pIdx) => (
        <div
          key={pIdx}
          style={{
            padding: "9mm 10mm",
            pageBreakAfter: pIdx < pages.length - 1 ? "always" : "auto",
            breakAfter: pIdx < pages.length - 1 ? "page" : "auto",
          }}
          className="space-y-3"
        >
          <div
            className={cn(
              "grid gap-3",
              layout === "2-up" ? "grid-cols-1" : "grid-cols-2",
            )}
          >
            {chunk.map((order) => {
              const zoneLabel = normalizeDeliveryZoneLabel(
                order.deliveryZone,
                order.shippingSnapshot.district,
              );
              const hist = order.customerHistory;
              return (
                <div
                  key={order.id}
                  style={{ breakInside: "avoid" }}
                  className="flex flex-col justify-between overflow-hidden rounded-lg border border-dashed border-slate-500 bg-white text-[8.5pt]"
                >
                  <div>
                    <div className="h-[4pt] w-full bg-[#1E3A5F]" />
                    <div className="flex items-center justify-between border-b-2 border-[#CDE3FE] bg-[#F8FBFF] px-3 py-2">
                      <span className="font-black uppercase text-[#1E3A5F]">
                        {brandName} · {order.orderNumber}
                      </span>
                      <span className="rounded bg-[#E8F1FD] px-2 py-0.5 text-[8pt] font-black text-[#1E3A5F] tabular-nums">
                        {order.codAmount > 0
                          ? `COD ${formatBdtPaisa(order.codAmount)}`
                          : "PAID"}
                      </span>
                    </div>

                    <div className="space-y-1.5 p-2.5">
                      {includeInternalNote && hist && (
                        <p className="rounded bg-amber-50 px-2 py-0.5 text-[7.5pt] font-bold text-amber-900">
                          Internal: {hist.badgeLabel} ({hist.deliveredCount} Del /{" "}
                          {hist.returnedCount} Ret)
                        </p>
                      )}
                      <p className="font-bold text-slate-900">
                        {order.shippingSnapshot.recipientName} ·{" "}
                        <span className="tabular-nums">
                          {order.phoneNormalized}
                        </span>
                      </p>
                      <p className="text-[8pt] text-slate-600">
                        {order.shippingSnapshot.addressLine} ·{" "}
                        <strong>{zoneLabel}</strong>
                      </p>
                      <table className="exec-table text-[8pt]">
                        <colgroup>
                          <col style={{ width: "42%" }} />
                          <col style={{ width: "24%" }} />
                          <col style={{ width: "10%" }} />
                          <col style={{ width: "16%" }} />
                          <col style={{ width: "8%" }} />
                        </colgroup>
                        <thead>
                          <tr className="bg-[#1E3A5F] text-white">
                            <th className="p-1.5 text-left">Product</th>
                            <th className="p-1.5 text-left">Size / Color</th>
                            <th className="p-1.5 text-center">Qty</th>
                            <th className="p-1.5 text-right">Total</th>
                            <th className="p-1.5 text-center">☐</th>
                          </tr>
                        </thead>
                        <tbody>
                          {order.items.map((it) => (
                            <tr
                              key={it.id}
                              className="border-b border-slate-200 odd:bg-white even:bg-[#F4F7FC]"
                            >
                              <td className="p-1.5 font-semibold">
                                {it.nameSnapshot}
                              </td>
                              <td className="p-1.5 text-slate-600">
                                {formatVariantSizeColour(it.size, it.colour)}
                              </td>
                              <td className="p-1.5 text-center tabular-nums">
                                {it.qty}
                              </td>
                              <td className="p-1.5 text-right font-bold tabular-nums">
                                {formatBdtPaisa(it.lineTotal)}
                              </td>
                              <td className="p-1.5 text-center">☐</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-200 bg-[#E8F1FD] px-3 py-1.5 text-[8pt]">
                    <span className="text-slate-600">
                      7-Day Exchange · {hotline}
                    </span>
                    <strong className="text-[#1E3A5F] tabular-nums">
                      Grand Total: {formatBdtPaisa(order.grandTotal)}
                    </strong>
                  </div>
                </div>
              );
            })}
          </div>
          <ExecPrintFooter
            settings={settings}
            policyNote="Batch Packing Slips"
            pageNumber={pIdx + 1}
            totalPages={pages.length}
          />
        </div>
      ))}
    </div>
  );
}

/**
 * 3. Courier Handover Manifest Print Sheet (Landscape A4)
 */
export function CourierManifestPrintSheet({
  orders,
  meta,
  settings,
}: {
  orders: AdminOrderDetailDto[];
  meta: {
    manifestRef: string;
    courierLabel: string;
    generatedAtIso: string;
  } | null;
  settings?: AdminSettingsPayload | null;
}) {
  if (!meta || orders.length === 0) return null;
  const totalCodPaisa = orders.reduce(
    (acc, o) => acc + Math.max(0, o.codAmount),
    0,
  );
  const totalPieces = orders.reduce(
    (acc, o) => acc + o.items.reduce((s, it) => s + it.qty, 0),
    0,
  );
  const insideCount = orders.filter(
    (o) =>
      normalizeDeliveryZoneLabel(
        o.deliveryZone,
        o.shippingSnapshot.district,
      ) === "Inside Dhaka",
  ).length;
  const outsideCount = orders.length - insideCount;

  const PAGE_ROWS = 18;
  const chunks: AdminOrderDetailDto[][] = [];
  for (let i = 0; i < orders.length; i += PAGE_ROWS) {
    chunks.push(orders.slice(i, i + PAGE_ROWS));
  }

  return (
    <div className="hidden print:block bg-white text-slate-900 text-[9pt]">
      {chunks.map((chunk, pageIdx) => {
        const isFirst = pageIdx === 0;
        const isLast = pageIdx === chunks.length - 1;
        const startIndex = pageIdx * PAGE_ROWS;

        return (
          <div
            key={pageIdx}
            style={{
              padding: "10mm 12mm",
              pageBreakAfter: isLast ? "auto" : "always",
              breakAfter: isLast ? "page" : "auto",
            }}
          >
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <ExecPrintHeader
                title="COURIER HANDOVER MANIFEST"
                subtitlePill={meta.courierLabel}
                refLabel="Ref"
                refValue={meta.manifestRef}
                timestampIso={meta.generatedAtIso}
                settings={settings}
                compact={!isFirst}
              />

              <div className="space-y-4 p-4">
                {isFirst && (
                  <div className="exec-avoid-break grid grid-cols-4 gap-3">
                    <ExecKpiCard
                      label="Total Parcels"
                      value={String(orders.length)}
                      tone="navy"
                    />
                    <ExecKpiCard
                      label="Total Items"
                      value={`${totalPieces} pcs`}
                      tone="slate"
                    />
                    <ExecKpiCard
                      label="Zone Split"
                      value={`${insideCount} Inside / ${outsideCount} Outside`}
                      tone="amber"
                    />
                    <ExecKpiCard
                      label="Total COD Receivable"
                      value={formatBdtPaisa(totalCodPaisa)}
                      tone="emerald"
                    />
                  </div>
                )}

                <table className="exec-table text-left text-[8.5pt]">
                  <colgroup>
                    <col style={{ width: "5%" }} />
                    <col style={{ width: "12%" }} />
                    <col style={{ width: "16%" }} />
                    <col style={{ width: "19%" }} />
                    <col style={{ width: "14%" }} />
                    <col style={{ width: "12%" }} />
                    <col style={{ width: "6%" }} />
                    <col style={{ width: "11%" }} />
                    <col style={{ width: "5%" }} />
                  </colgroup>
                  <thead>
                    <tr className="bg-[#1E3A5F] text-[8.5pt] font-bold uppercase tracking-wider text-white">
                      <th className="px-2 py-2">SL</th>
                      <th className="px-2 py-2">Order No</th>
                      <th className="px-2 py-2">Tracking Code</th>
                      <th className="px-2 py-2">Customer Name</th>
                      <th className="px-2 py-2">Phone</th>
                      <th className="px-2 py-2">Delivery Zone</th>
                      <th className="px-2 py-2 text-center">Pcs</th>
                      <th className="px-2 py-2 text-right">COD Due</th>
                      <th className="px-2 py-2 text-center">☐</th>
                    </tr>
                  </thead>
                  <tbody>
                    {chunk.map((o, idx) => {
                      const pcs = o.items.reduce((acc, it) => acc + it.qty, 0);
                      const tracking =
                        o.courierTrackingCode || o.trackingCode || "—";
                      const zoneLabel = normalizeDeliveryZoneLabel(
                        o.deliveryZone,
                        o.shippingSnapshot.district,
                      );
                      return (
                        <tr
                          key={o.id}
                          className="border-b border-slate-200 odd:bg-white even:bg-[#F4F7FC]"
                        >
                          <td className="px-2 py-1.5 tabular-nums">
                            {startIndex + idx + 1}
                          </td>
                          <td className="px-2 py-1.5 font-bold text-[#1E3A5F] tabular-nums">
                            {o.orderNumber}
                          </td>
                          <td className="px-2 py-1.5 font-mono text-[8pt] tabular-nums">
                            {tracking}
                          </td>
                          <td className="px-2 py-1.5 font-semibold">
                            {o.shippingSnapshot.recipientName}
                          </td>
                          <td className="px-2 py-1.5 tabular-nums">
                            {o.phoneNormalized}
                          </td>
                          <td className="px-2 py-1.5">
                            <span
                              className={cn(
                                "inline-block rounded-full px-2 py-0.5 text-[7.5pt] font-bold",
                                zoneLabel === "Inside Dhaka"
                                  ? "bg-blue-100 text-blue-800"
                                  : "bg-slate-100 text-slate-700",
                              )}
                            >
                              {zoneLabel}
                            </span>
                          </td>
                          <td className="px-2 py-1.5 text-center tabular-nums">
                            {pcs}
                          </td>
                          <td className="px-2 py-1.5 text-right font-bold tabular-nums">
                            {o.codAmount > 0
                              ? formatBdtPaisa(o.codAmount)
                              : "PAID"}
                          </td>
                          <td className="px-2 py-1.5 text-center font-bold">
                            ☐
                          </td>
                        </tr>
                      );
                    })}
                    {isLast && (
                      <tr className="border-t-2 border-[#2563EB] bg-[#E8F1FD] font-black text-[#1E3A5F]">
                        <td className="px-2 py-2" colSpan={6}>
                          Manifest Totals ({orders.length} parcels)
                        </td>
                        <td className="px-2 py-2 text-center tabular-nums">
                          {totalPieces}
                        </td>
                        <td className="px-2 py-2 text-right tabular-nums">
                          {formatBdtPaisa(totalCodPaisa)}
                        </td>
                        <td />
                      </tr>
                    )}
                  </tbody>
                </table>

                {isLast && (
                  <div className="exec-avoid-break grid grid-cols-3 gap-4 pt-3">
                    <div className="rounded-lg border border-slate-300 bg-slate-50/70 p-2.5 pt-9 text-[8.5pt] font-bold text-slate-700">
                      Handed Over By (Name &amp; Signature)
                    </div>
                    <div className="rounded-lg border border-slate-300 bg-slate-50/70 p-2.5 pt-9 text-[8.5pt] font-bold text-slate-700">
                      Date &amp; Time
                    </div>
                    <div className="rounded-lg border border-slate-300 bg-slate-50/70 p-2.5 pt-9 text-[8.5pt] font-bold text-slate-700">
                      Received By (Rider Name, Phone &amp; Signature)
                    </div>
                  </div>
                )}

                <ExecPrintFooter
                  settings={settings}
                  policyNote={`Handover Manifest ${meta.manifestRef}`}
                  pageNumber={pageIdx + 1}
                  totalPages={chunks.length}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * 4. Monthly Sales & Courier Report + Restock List Print Sheet (Landscape A4)
 */
export function MonthlyReportPrintSheet({
  report,
  settings,
  section = "full",
  aiAnalysis,
  includeAiAnalysis = true,
  askAiNote,
  includeAskAiNote = false,
}: {
  report: AdminMonthlyReportDto | null;
  settings?: AdminSettingsPayload | null;
  section?: "full" | "restock";
  aiAnalysis?: AdminAiMonthlyAnalysisDto | null;
  includeAiAnalysis?: boolean;
  askAiNote?: AdminAiReportAskDto | null;
  includeAskAiNote?: boolean;
}) {
  if (!report) return null;
  const s = report.salesSummary;
  const restockTotalQty = report.restockList.reduce(
    (sum, r) => sum + r.recommendedReorderQty,
    0,
  );
  const courierTotalDispatched = report.courierSummary.reduce(
    (sum, c) => sum + c.totalDispatched,
    0,
  );
  const courierTotalDelivered = report.courierSummary.reduce(
    (sum, c) => sum + c.deliveredCount,
    0,
  );
  const courierTotalCollected = report.courierSummary.reduce(
    (sum, c) => sum + c.codCollectedPaisa,
    0,
  );
  const showAiBlock = Boolean(
    section === "full" && aiAnalysis && includeAiAnalysis,
  );
  const hasSecondPage = section === "full" && report.restockList.length > 0;
  const totalPages = hasSecondPage ? 2 : 1;

  return (
    <div className="hidden print:block bg-white text-slate-900 text-[9pt]">
      {/* Page 1 */}
      <div
        style={{
          padding: "10mm 12mm",
          pageBreakAfter: hasSecondPage ? "always" : "auto",
          breakAfter: hasSecondPage ? "page" : "auto",
        }}
      >
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <ExecPrintHeader
            title={
              section === "restock"
                ? "PRIORITY RESTOCK PLAN"
                : "MONTHLY SALES, COURIER & RESTOCK REPORT"
            }
            subtitlePill={
              section === "restock"
                ? `30-DAY VELOCITY · ${report.month}`
                : `PERIOD: ${report.month}`
            }
            refLabel={section === "restock" ? "Queue" : "Statement"}
            refValue={
              section === "restock"
                ? `${report.restockList.length} SKUs (+${restockTotalQty} pcs)`
                : report.month
            }
            timestampIso={report.generatedAt}
            settings={settings}
          />

          <div className="space-y-4 p-4">
            {section === "full" && (
              <>
                <div className="exec-avoid-break grid grid-cols-4 gap-3">
                  <ExecKpiCard
                    label="Active Orders"
                    value={String(s.nonCancelledOrders)}
                    hint={`Inside Dhaka: ${s.insideDhakaCount} · Outside: ${s.outsideDhakaCount}`}
                    tone="navy"
                  />
                  <ExecKpiCard
                    label="Gross Order Value"
                    value={formatBdtPaisa(s.grossOrderValuePaisa)}
                    tone="slate"
                  />
                  <ExecKpiCard
                    label="Delivered Revenue"
                    value={formatBdtPaisa(s.deliveredRevenuePaisa)}
                    hint={`${s.deliveredOrders} delivered`}
                    tone="emerald"
                  />
                  <ExecKpiCard
                    label="COD / bKash Split"
                    value={`${s.codOrdersCount} / ${s.bkashOrdersCount}`}
                    tone="amber"
                  />
                </div>

                {showAiBlock && aiAnalysis && (
                  <div className="exec-avoid-break rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 text-[8.5pt] space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black uppercase tracking-wider text-[#1E3A5F]">
                        AI Monthly Takeaways
                      </span>
                      <span className="rounded-full border border-indigo-200 bg-white px-2 py-0.5 text-[7.5pt] font-bold text-indigo-800">
                        {aiAnalysis.aiPowered
                          ? "AI Insight · Review before acting"
                          : "Rule-Based Fallback"}
                      </span>
                    </div>
                    <p className="font-bold text-slate-900">
                      {aiAnalysis.takeawayHeadline}
                    </p>
                    <p className="text-slate-700">{aiAnalysis.momShiftSummary}</p>
                    <div className="grid grid-cols-2 gap-3 pt-0.5 text-[8pt] text-slate-700">
                      <p>
                        <strong>Zone Variance:</strong>{" "}
                        {aiAnalysis.zoneVarianceNote}
                      </p>
                      <p>
                        <strong>Courier Insight:</strong>{" "}
                        {aiAnalysis.courierInsight}
                      </p>
                    </div>
                  </div>
                )}

                <div>
                  <h2 className="mb-1.5 text-[9pt] font-black uppercase tracking-wider text-[#1E3A5F]">
                    Courier Performance Summary
                  </h2>
                  <table className="exec-table text-left text-[8.5pt]">
                    <colgroup>
                      <col style={{ width: "24%" }} />
                      <col style={{ width: "14%" }} />
                      <col style={{ width: "14%" }} />
                      <col style={{ width: "16%" }} />
                      <col style={{ width: "14%" }} />
                      <col style={{ width: "18%" }} />
                    </colgroup>
                    <thead>
                      <tr className="bg-[#1E3A5F] text-[8.5pt] font-bold uppercase tracking-wider text-white">
                        <th className="px-2 py-2">Courier</th>
                        <th className="px-2 py-2 text-right">Dispatched</th>
                        <th className="px-2 py-2 text-right">Delivered</th>
                        <th className="px-2 py-2 text-right">Ret / Fail</th>
                        <th className="px-2 py-2 text-right">Success %</th>
                        <th className="px-2 py-2 text-right">COD Collected</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.courierSummary.map((c) => (
                        <tr
                          key={c.courierName}
                          className="border-b border-slate-200 odd:bg-white even:bg-[#F4F7FC]"
                        >
                          <td className="px-2 py-1.5 font-bold text-slate-900">
                            {c.courierName}
                          </td>
                          <td className="px-2 py-1.5 text-right tabular-nums">
                            {c.totalDispatched}
                          </td>
                          <td className="px-2 py-1.5 text-right tabular-nums">
                            {c.deliveredCount}
                          </td>
                          <td className="px-2 py-1.5 text-right tabular-nums">
                            {c.returnedCount} / {c.failedCount}
                          </td>
                          <td className="px-2 py-1.5 text-right font-bold tabular-nums">
                            {c.successRatePct}%
                          </td>
                          <td className="px-2 py-1.5 text-right font-bold tabular-nums">
                            {formatBdtPaisa(c.codCollectedPaisa)}
                          </td>
                        </tr>
                      ))}
                      <tr className="border-t-2 border-[#2563EB] bg-[#E8F1FD] font-black text-[#1E3A5F]">
                        <td className="px-2 py-2">Courier Totals</td>
                        <td className="px-2 py-2 text-right tabular-nums">
                          {courierTotalDispatched}
                        </td>
                        <td className="px-2 py-2 text-right tabular-nums">
                          {courierTotalDelivered}
                        </td>
                        <td className="px-2 py-2" />
                        <td className="px-2 py-2" />
                        <td className="px-2 py-2 text-right tabular-nums">
                          {formatBdtPaisa(courierTotalCollected)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {!hasSecondPage && includeAskAiNote && (
                  <AskAiPrintNoteBlock note={askAiNote} />
                )}
              </>
            )}

            {section === "restock" && (
              <RestockTableBlock
                items={report.restockList}
                restockTotalQty={restockTotalQty}
              />
            )}

            <ExecPrintFooter
              settings={settings}
              pageNumber={1}
              totalPages={totalPages}
            />
          </div>
        </div>
      </div>

      {/* Page 2: Priority Restock List when Full report has restock items */}
      {hasSecondPage && (
        <div style={{ padding: "10mm 12mm" }}>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <ExecPrintHeader
              title="MONTHLY REPORT — PRIORITY RESTOCK PLAN"
              subtitlePill={`30-DAY VELOCITY · ${report.month}`}
              refLabel="Queue"
              refValue={`${report.restockList.length} SKUs (+${restockTotalQty} pcs)`}
              timestampIso={report.generatedAt}
              settings={settings}
              compact
            />

            <div className="space-y-4 p-4">
              <RestockTableBlock
                items={report.restockList}
                restockTotalQty={restockTotalQty}
              />

              {includeAskAiNote && <AskAiPrintNoteBlock note={askAiNote} />}

              <ExecPrintFooter
                settings={settings}
                pageNumber={2}
                totalPages={totalPages}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function RestockTableBlock({
  items,
  restockTotalQty,
}: {
  items: AdminMonthlyReportDto["restockList"];
  restockTotalQty: number;
}) {
  return (
    <div>
      <h2 className="mb-1.5 text-[9pt] font-black uppercase tracking-wider text-[#1E3A5F]">
        Priority Restock List (30-Day Velocity)
      </h2>
      <table className="exec-table text-left text-[8.5pt]">
        <colgroup>
          <col style={{ width: "11%" }} />
          <col style={{ width: "15%" }} />
          <col style={{ width: "30%" }} />
          <col style={{ width: "16%" }} />
          <col style={{ width: "9%" }} />
          <col style={{ width: "9%" }} />
          <col style={{ width: "10%" }} />
        </colgroup>
        <thead>
          <tr className="bg-[#1E3A5F] text-[8.5pt] font-bold uppercase tracking-wider text-white">
            <th className="px-2 py-2">Priority</th>
            <th className="px-2 py-2">SKU</th>
            <th className="px-2 py-2">Product Name</th>
            <th className="px-2 py-2">Size / Color</th>
            <th className="px-2 py-2 text-right">Stock</th>
            <th className="px-2 py-2 text-right">30D Sold</th>
            <th className="px-2 py-2 text-right">Reorder</th>
          </tr>
        </thead>
        <tbody>
          {items.map((r) => (
            <tr
              key={r.variantId}
              className="border-b border-slate-200 odd:bg-white even:bg-[#F4F7FC]"
            >
              <td className="px-2 py-1.5">
                <span
                  className={cn(
                    "inline-block rounded-full px-2 py-0.5 text-[7.5pt] font-extrabold uppercase",
                    r.priority === "URGENT"
                      ? "bg-rose-100 text-rose-800"
                      : "bg-amber-100 text-amber-800",
                  )}
                >
                  {r.priority}
                </span>
              </td>
              <td className="px-2 py-1.5 font-mono font-bold text-slate-700">
                {r.sku}
              </td>
              <td className="px-2 py-1.5 font-bold text-slate-900">
                {r.productName}
              </td>
              <td className="px-2 py-1.5 text-slate-700">
                {formatVariantSizeColour(r.size, r.colour)}
              </td>
              <td className="px-2 py-1.5 text-right font-bold tabular-nums">
                {r.currentStock}
              </td>
              <td className="px-2 py-1.5 text-right tabular-nums">
                {r.sold30d}
              </td>
              <td className="px-2 py-1.5 text-right font-black text-[#1E3A5F] tabular-nums">
                +{r.recommendedReorderQty}
              </td>
            </tr>
          ))}
          <tr className="border-t-2 border-[#2563EB] bg-[#E8F1FD] font-black text-[#1E3A5F]">
            <td className="px-2 py-2" colSpan={6}>
              Total Recommended Reorder ({items.length} SKUs)
            </td>
            <td className="px-2 py-2 text-right tabular-nums">
              +{restockTotalQty} pcs
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/**
 * 5. Warehouse SKU Pick List Print Sheet (Landscape A4)
 */
export function PickListPrintSheet({
  pickList,
  settings,
}: {
  pickList: AdminPickListResponseDto | null;
  settings?: AdminSettingsPayload | null;
}) {
  if (!pickList) return null;
  const PAGE_ROWS = 18;
  const chunks: AdminPickListResponseDto["items"][] = [];
  for (let i = 0; i < pickList.items.length; i += PAGE_ROWS) {
    chunks.push(pickList.items.slice(i, i + PAGE_ROWS));
  }
  if (chunks.length === 0) chunks.push([]);

  return (
    <div className="hidden print:block bg-white text-slate-900 text-[9pt]">
      {chunks.map((chunk, pageIdx) => {
        const isFirst = pageIdx === 0;
        const isLast = pageIdx === chunks.length - 1;
        const startIdx = pageIdx * PAGE_ROWS;

        return (
          <div
            key={pageIdx}
            style={{
              padding: "10mm 12mm",
              pageBreakAfter: isLast ? "auto" : "always",
              breakAfter: isLast ? "page" : "auto",
            }}
          >
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <ExecPrintHeader
                title="WAREHOUSE SKU PICK LIST"
                subtitlePill="BIN ORDER PICKING"
                refLabel="Ref"
                refValue={pickList.referenceId}
                timestampIso={pickList.generatedAt}
                settings={settings}
                compact={!isFirst}
              />

              <div className="space-y-4 p-4">
                {isFirst && (
                  <div className="exec-avoid-break grid grid-cols-4 gap-3">
                    <ExecKpiCard
                      label="Total Orders"
                      value={String(pickList.totalOrders)}
                      tone="navy"
                    />
                    <ExecKpiCard
                      label="Unique SKUs"
                      value={String(pickList.items.length)}
                      tone="slate"
                    />
                    <ExecKpiCard
                      label="Total Pieces"
                      value={String(pickList.totalPieces)}
                      tone="emerald"
                    />
                    <ExecKpiCard
                      label="Workflow"
                      value="Group Pick -> Pack"
                      tone="amber"
                    />
                  </div>
                )}

                <table className="exec-table text-left text-[8.5pt]">
                  <colgroup>
                    <col style={{ width: "5%" }} />
                    <col style={{ width: "14%" }} />
                    <col style={{ width: "26%" }} />
                    <col style={{ width: "14%" }} />
                    <col style={{ width: "9%" }} />
                    <col style={{ width: "9%" }} />
                    <col style={{ width: "17%" }} />
                    <col style={{ width: "6%" }} />
                  </colgroup>
                  <thead>
                    <tr className="bg-[#1E3A5F] text-[8.5pt] font-bold uppercase tracking-wider text-white">
                      <th className="px-2 py-2">SL</th>
                      <th className="px-2 py-2">SKU</th>
                      <th className="px-2 py-2">Product Name</th>
                      <th className="px-2 py-2">Size / Color</th>
                      <th className="px-2 py-2 text-right">Needed</th>
                      <th className="px-2 py-2 text-right">In Stock</th>
                      <th className="px-2 py-2">Order Nos</th>
                      <th className="px-2 py-2 text-center">☐</th>
                    </tr>
                  </thead>
                  <tbody>
                    {chunk.map((item, idx) => (
                      <tr
                        key={`${item.sku}-${idx}`}
                        className="border-b border-slate-200 odd:bg-white even:bg-[#F4F7FC]"
                      >
                        <td className="px-2 py-1.5 tabular-nums">
                          {startIdx + idx + 1}
                        </td>
                        <td className="px-2 py-1.5 font-mono font-bold text-[#1E3A5F]">
                          {item.sku}
                        </td>
                        <td className="px-2 py-1.5 font-bold text-slate-900">
                          {item.productName}
                        </td>
                        <td className="px-2 py-1.5 font-medium text-slate-700">
                          {formatVariantSizeColour(item.size, item.colour)}
                        </td>
                        <td className="px-2 py-1.5 text-right font-black text-[#1E3A5F] tabular-nums">
                          {item.totalQty}
                        </td>
                        <td className="px-2 py-1.5 text-right tabular-nums">
                          {item.currentStock}
                        </td>
                        <td className="px-2 py-1.5 text-[8pt] text-slate-600">
                          {item.orderNumbers.join(", ")}
                        </td>
                        <td className="px-2 py-1.5 text-center font-bold">☐</td>
                      </tr>
                    ))}
                    {isLast && (
                      <tr className="border-t-2 border-[#2563EB] bg-[#E8F1FD] font-black text-[#1E3A5F]">
                        <td className="px-2 py-2" colSpan={4}>
                          Pick List Totals ({pickList.items.length} SKUs ·{" "}
                          {pickList.totalOrders} orders)
                        </td>
                        <td className="px-2 py-2 text-right tabular-nums">
                          {pickList.totalPieces}
                        </td>
                        <td colSpan={3} />
                      </tr>
                    )}
                  </tbody>
                </table>

                {isLast && (
                  <div className="exec-avoid-break grid grid-cols-2 gap-8 pt-4 text-[8.5pt]">
                    <div className="rounded-lg border border-slate-300 bg-slate-50/70 p-3 pt-8 font-bold text-slate-700">
                      Picked By (Name &amp; Signature)
                    </div>
                    <div className="rounded-lg border border-slate-300 bg-slate-50/70 p-3 pt-8 font-bold text-slate-700">
                      Verified By (Supervisor &amp; Time)
                    </div>
                  </div>
                )}

                <ExecPrintFooter
                  settings={settings}
                  policyNote={`Pick Reference ${pickList.referenceId}`}
                  pageNumber={pageIdx + 1}
                  totalPages={chunks.length}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * 6. Exchange / Return Note Print Sheet (Portrait A4 / A5)
 */
export function ExchangeNotePrintSheet({
  note,
  order,
  layout = "a4",
  settings,
}: {
  note: AdminExchangeNoteDto | null;
  order?: AdminOrderDetailDto | null;
  layout?: "a4" | "a5";
  settings?: AdminSettingsPayload | null;
}) {
  if (!note) return null;
  const compact = layout === "a5";

  return (
    <div
      style={{ padding: compact ? "7mm 9mm" : "10mm 12mm" }}
      className={cn(
        "hidden print:block bg-white text-slate-900",
        compact ? "text-[8.5pt]" : "text-[9pt]",
      )}
    >
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <ExecPrintHeader
          title={
            note.type === "exchange"
              ? "EXCHANGE NOTE"
              : "RETURN & INSPECTION NOTE"
          }
          subtitlePill={`STATUS: ${note.status.toUpperCase()}`}
          refLabel="Order"
          refValue={`${note.noteNumber} (${note.orderNumber || order?.orderNumber || note.orderId})`}
          timestampIso={note.createdAt}
          settings={settings}
          compact={compact}
        />

        <div className={cn("space-y-3.5", compact ? "p-3.5" : "p-5")}>
          {order && (
            <div className="exec-avoid-break rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <p className="font-bold text-slate-900">
                Customer: {order.shippingSnapshot.recipientName} (
                {order.shippingSnapshot.phone})
              </p>
              <p className="text-slate-600">
                {order.shippingSnapshot.addressLine} ·{" "}
                {normalizeDeliveryZoneLabel(
                  order.deliveryZone,
                  order.shippingSnapshot.district,
                )}
              </p>
            </div>
          )}

          <p className="rounded-lg border border-[#1E3A5F]/15 bg-[#F0F7FF] px-3 py-2 text-slate-800">
            <strong className="text-[#1E3A5F]">Reason:</strong> {note.reason}
          </p>

          <div className="space-y-1.5">
            <p className="text-[9pt] font-black uppercase tracking-wider text-[#1E3A5F]">
              Returned / Incoming Items
            </p>
            <table className="exec-table text-left text-[8.5pt]">
              <colgroup>
                <col style={{ width: "36%" }} />
                <col style={{ width: "22%" }} />
                <col style={{ width: "18%" }} />
                <col style={{ width: "9%" }} />
                <col style={{ width: "15%" }} />
              </colgroup>
              <thead>
                <tr className="bg-[#1E3A5F] text-[8.5pt] font-bold uppercase text-white">
                  <th className="px-2 py-2">Product Name</th>
                  <th className="px-2 py-2">Size / Color</th>
                  <th className="px-2 py-2">SKU</th>
                  <th className="px-2 py-2 text-right">Qty</th>
                  <th className="px-2 py-2 text-right">Unit Price</th>
                </tr>
              </thead>
              <tbody>
                {note.returnedItems.map((it, i) => (
                  <tr
                    key={i}
                    className="border-b border-slate-200 odd:bg-white even:bg-[#F4F7FC]"
                  >
                    <td className="px-2 py-1.5 font-bold">{it.productName}</td>
                    <td className="px-2 py-1.5 text-slate-700">
                      {it.variantLabel}
                    </td>
                    <td className="px-2 py-1.5 font-mono text-[8pt] text-slate-500">
                      {it.sku || "—"}
                    </td>
                    <td className="px-2 py-1.5 text-right font-bold tabular-nums">
                      {it.qty}
                    </td>
                    <td className="px-2 py-1.5 text-right tabular-nums">
                      {formatBdtPaisa(it.unitPrice)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {note.replacementItems.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[9pt] font-black uppercase tracking-wider text-emerald-800">
                Replacement / Outgoing Items
              </p>
              <table className="exec-table text-left text-[8.5pt]">
                <colgroup>
                  <col style={{ width: "36%" }} />
                  <col style={{ width: "22%" }} />
                  <col style={{ width: "18%" }} />
                  <col style={{ width: "9%" }} />
                  <col style={{ width: "15%" }} />
                </colgroup>
                <thead>
                  <tr className="bg-[#1E3A5F] text-[8.5pt] font-bold uppercase text-white">
                    <th className="px-2 py-2">Product Name</th>
                    <th className="px-2 py-2">Size / Color</th>
                    <th className="px-2 py-2">SKU</th>
                    <th className="px-2 py-2 text-right">Qty</th>
                    <th className="px-2 py-2 text-right">Unit Price</th>
                  </tr>
                </thead>
                <tbody>
                  {note.replacementItems.map((it, i) => (
                    <tr
                      key={i}
                      className="border-b border-slate-200 odd:bg-white even:bg-[#F4F7FC]"
                    >
                      <td className="px-2 py-1.5 font-bold">
                        {it.productName}
                      </td>
                      <td className="px-2 py-1.5 text-slate-700">
                        {it.variantLabel}
                      </td>
                      <td className="px-2 py-1.5 font-mono text-[8pt] text-slate-500">
                        {it.sku || "—"}
                      </td>
                      <td className="px-2 py-1.5 text-right font-bold tabular-nums">
                        {it.qty}
                      </td>
                      <td className="px-2 py-1.5 text-right tabular-nums">
                        {formatBdtPaisa(it.unitPrice)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="exec-avoid-break space-y-1 rounded-xl border border-slate-200 bg-[#F4F7FC] p-3">
            <div className="flex justify-between text-slate-700">
              <span>Extra Delivery Fee</span>
              <span className="tabular-nums">
                {formatBdtPaisa(note.extraDeliveryFee)}
              </span>
            </div>
            <div className="flex justify-between text-slate-700">
              <span>Price / Manual Adjustment</span>
              <span className="tabular-nums">
                {formatBdtPaisa(note.adjustmentAmount)}
              </span>
            </div>
            <div className="flex justify-between rounded bg-[#E8F1FD] px-2.5 py-1.5 text-xs font-black text-[#1E3A5F]">
              <span>
                {note.netDifference > 0
                  ? "Customer Pays"
                  : note.netDifference < 0
                    ? "Store Refunds"
                    : "Net Difference"}
              </span>
              <span className="tabular-nums">
                {formatBdtPaisa(Math.abs(note.netDifference))}
              </span>
            </div>
          </div>

          <p className="font-bold text-[#1E3A5F]">
            ☐ Item Condition &amp; Hangtags Verified · 7 Days Exchange Policy
          </p>

          <div className="exec-avoid-break grid grid-cols-2 gap-8 pt-3 text-[8.5pt]">
            <div className="rounded-lg border border-slate-300 bg-slate-50/70 p-2.5 pt-7 font-bold text-slate-700">
              Warehouse Inspection
            </div>
            <div className="rounded-lg border border-slate-300 bg-slate-50/70 p-2.5 pt-7 font-bold text-slate-700">
              Customer / Rider Acknowledgement
            </div>
          </div>

          <ExecPrintFooter
            settings={settings}
            policyNote="7 Days Exchange Policy"
            pageNumber={1}
            totalPages={1}
          />
        </div>
      </div>
    </div>
  );
}

/**
 * 7. Refund Voucher Print Sheet (Portrait A4 / A5)
 */
export function RefundVoucherPrintSheet({
  voucher,
  order,
  layout = "a4",
  settings,
}: {
  voucher: AdminRefundVoucherDto | null;
  order?: AdminOrderDetailDto | null;
  layout?: "a4" | "a5";
  settings?: AdminSettingsPayload | null;
}) {
  if (!voucher) return null;
  const compact = layout === "a5";

  return (
    <div
      style={{ padding: compact ? "7mm 9mm" : "10mm 12mm" }}
      className={cn(
        "hidden print:block bg-white text-slate-900",
        compact ? "text-[8.5pt]" : "text-[9pt]",
      )}
    >
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <ExecPrintHeader
          title="OFFICIAL REFUND VOUCHER"
          subtitlePill={`STATUS: ${voucher.status.toUpperCase()}`}
          refLabel="Voucher"
          refValue={voucher.voucherNumber}
          timestampIso={voucher.issuedAt}
          settings={settings}
          compact={compact}
        />

        <div className={cn("space-y-4", compact ? "p-3.5" : "p-5")}>
          <div className="exec-avoid-break flex items-center justify-between rounded-xl border border-rose-200 border-t-[3px] border-t-rose-600 bg-rose-50/60 p-4">
            <div>
              <p className="text-[8.5pt] font-bold uppercase tracking-wider text-rose-700">
                Authorized Refund Amount
              </p>
              <p className="mt-1 text-2xl font-black text-rose-900 tabular-nums">
                {formatBdtPaisa(voucher.amount)}
              </p>
            </div>
            <div className="text-right">
              <span className="inline-block rounded-full bg-[#1E3A5F] px-3 py-0.5 text-[8.5pt] font-extrabold uppercase text-white">
                {voucher.method}
              </span>
              <p className="mt-1 font-semibold text-slate-700">
                Account: {voucher.accountRef}
              </p>
            </div>
          </div>

          <table className="exec-table text-left text-[9pt]">
            <colgroup>
              <col style={{ width: "30%" }} />
              <col style={{ width: "70%" }} />
            </colgroup>
            <tbody>
              <tr className="border-b border-slate-200 bg-white">
                <th className="bg-[#F4F7FC] px-3 py-2 font-bold text-[#1E3A5F]">
                  Linked Order
                </th>
                <td className="px-3 py-2 font-bold">
                  {voucher.orderNumber || order?.orderNumber || voucher.orderId}
                </td>
              </tr>
              <tr className="border-b border-slate-200 bg-white">
                <th className="bg-[#F4F7FC] px-3 py-2 font-bold text-[#1E3A5F]">
                  Recipient
                </th>
                <td className="px-3 py-2">
                  {voucher.recipientName ||
                    order?.shippingSnapshot.recipientName ||
                    "—"}{" "}
                  (
                  {voucher.recipientPhone ||
                    order?.shippingSnapshot.phone ||
                    "—"}
                  )
                </td>
              </tr>
              <tr className="border-b border-slate-200 bg-white">
                <th className="bg-[#F4F7FC] px-3 py-2 font-bold text-[#1E3A5F]">
                  Transaction / Ref ID
                </th>
                <td className="px-3 py-2 font-mono">
                  {voucher.transactionId || "—"}
                </td>
              </tr>
              <tr className="border-b border-slate-200 bg-white">
                <th className="bg-[#F4F7FC] px-3 py-2 font-bold text-[#1E3A5F]">
                  Reason
                </th>
                <td className="px-3 py-2">{voucher.reason}</td>
              </tr>
              {voucher.note && (
                <tr className="border-b border-slate-200 bg-white">
                  <th className="bg-[#F4F7FC] px-3 py-2 font-bold text-[#1E3A5F]">
                    Note
                  </th>
                  <td className="px-3 py-2">{voucher.note}</td>
                </tr>
              )}
            </tbody>
          </table>

          <div className="exec-avoid-break grid grid-cols-3 gap-4 pt-6 text-[8.5pt]">
            <div className="rounded-lg border border-slate-300 bg-slate-50/70 p-2.5 pt-8 font-bold text-slate-700">
              Approved By
            </div>
            <div className="rounded-lg border border-slate-300 bg-slate-50/70 p-2.5 pt-8 font-bold text-slate-700">
              Paid By (Accounts)
            </div>
            <div className="rounded-lg border border-slate-300 bg-slate-50/70 p-2.5 pt-8 font-bold text-slate-700">
              Received Reference
            </div>
          </div>

          <ExecPrintFooter settings={settings} pageNumber={1} totalPages={1} />
        </div>
      </div>
    </div>
  );
}

/**
 * 8. Courier COD Reconciliation Print Sheet (Landscape A4)
 */
export function CodReconciliationPrintSheet({
  meta,
  rows,
  settings,
}: {
  meta: {
    courier: string;
    from: string;
    to: string;
    generatedAt: string;
  } | null;
  rows: CodReconciliationPdfRow[];
  settings?: AdminSettingsPayload | null;
}) {
  if (!meta) return null;
  const totalCod = rows.reduce((s, r) => s + r.codAmountPaisa, 0);
  const totalNet = rows.reduce((s, r) => s + r.netPayablePaisa, 0);
  const totalActual = rows.reduce((s, r) => s + (r.actualPayoutPaisa ?? 0), 0);
  const totalVar = rows.reduce((s, r) => s + r.variancePaisa, 0);

  const PAGE_ROWS = 18;
  const chunks: CodReconciliationPdfRow[][] = [];
  for (let i = 0; i < rows.length; i += PAGE_ROWS) {
    chunks.push(rows.slice(i, i + PAGE_ROWS));
  }
  if (chunks.length === 0) chunks.push([]);

  return (
    <div className="hidden print:block bg-white text-slate-900 text-[9pt]">
      {chunks.map((chunk, pageIdx) => {
        const isFirst = pageIdx === 0;
        const isLast = pageIdx === chunks.length - 1;
        return (
          <div
            key={pageIdx}
            style={{
              padding: "10mm 12mm",
              pageBreakAfter: isLast ? "auto" : "always",
              breakAfter: isLast ? "page" : "auto",
            }}
          >
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <ExecPrintHeader
                title="COURIER COD RECONCILIATION"
                subtitlePill={`${meta.courier} · ${meta.from} to ${meta.to}`}
                refLabel="Parcels"
                refValue={`${rows.length} Parcels`}
                timestampIso={meta.generatedAt}
                settings={settings}
                compact={!isFirst}
              />

              <div className="space-y-4 p-4">
                {isFirst && (
                  <div className="exec-avoid-break grid grid-cols-4 gap-3">
                    <ExecKpiCard
                      label="Total COD Due"
                      value={formatBdtPaisa(totalCod)}
                      tone="navy"
                    />
                    <ExecKpiCard
                      label="Estimated Net Payable"
                      value={formatBdtPaisa(totalNet)}
                      tone="slate"
                    />
                    <ExecKpiCard
                      label="Actual Payout Received"
                      value={formatBdtPaisa(totalActual)}
                      tone="emerald"
                    />
                    <ExecKpiCard
                      label="Net Variance"
                      value={formatBdtPaisa(totalVar)}
                      tone={
                        totalVar < 0
                          ? "rose"
                          : totalVar > 0
                            ? "navy"
                            : "emerald"
                      }
                    />
                  </div>
                )}

                <table className="exec-table text-left text-[8.5pt]">
                  <colgroup>
                    <col style={{ width: "12%" }} />
                    <col style={{ width: "15%" }} />
                    <col style={{ width: "17%" }} />
                    <col style={{ width: "12%" }} />
                    <col style={{ width: "10%" }} />
                    <col style={{ width: "10%" }} />
                    <col style={{ width: "10%" }} />
                    <col style={{ width: "8%" }} />
                    <col style={{ width: "6%" }} />
                  </colgroup>
                  <thead>
                    <tr className="bg-[#1E3A5F] text-[8.5pt] font-bold uppercase tracking-wider text-white">
                      <th className="px-2 py-2">Order No</th>
                      <th className="px-2 py-2">Tracking</th>
                      <th className="px-2 py-2">Customer</th>
                      <th className="px-2 py-2">Zone</th>
                      <th className="px-2 py-2 text-right">COD Due</th>
                      <th className="px-2 py-2 text-right">Net Payable</th>
                      <th className="px-2 py-2 text-right">Actual Payout</th>
                      <th className="px-2 py-2 text-right">Variance</th>
                      <th className="px-2 py-2 text-center">Match</th>
                    </tr>
                  </thead>
                  <tbody>
                    {chunk.map((r) => {
                      const status =
                        r.actualPayoutPaisa === null
                          ? "PENDING"
                          : r.variancePaisa === 0
                            ? "MATCHED"
                            : r.variancePaisa < 0
                              ? "SHORT"
                              : "EXCESS";
                      const pill =
                        status === "MATCHED"
                          ? "bg-emerald-100 text-emerald-800"
                          : status === "SHORT"
                            ? "bg-rose-100 text-rose-800"
                            : status === "EXCESS"
                              ? "bg-blue-100 text-blue-800"
                              : "bg-slate-100 text-slate-700";

                      return (
                        <tr
                          key={r.orderNumber}
                          className="border-b border-slate-200 odd:bg-white even:bg-[#F4F7FC]"
                        >
                          <td className="px-2 py-1.5 font-bold text-[#1E3A5F]">
                            {r.orderNumber}
                          </td>
                          <td className="px-2 py-1.5 font-mono text-[8pt]">
                            {r.trackingCode || "—"}
                          </td>
                          <td className="px-2 py-1.5 font-medium">
                            {r.customerName}
                          </td>
                          <td className="px-2 py-1.5 text-slate-600">
                            {r.city}
                          </td>
                          <td className="px-2 py-1.5 text-right tabular-nums">
                            {formatBdtPaisa(r.codAmountPaisa)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-bold tabular-nums">
                            {formatBdtPaisa(r.netPayablePaisa)}
                          </td>
                          <td className="px-2 py-1.5 text-right tabular-nums">
                            {r.actualPayoutPaisa !== null
                              ? formatBdtPaisa(r.actualPayoutPaisa)
                              : "—"}
                          </td>
                          <td className="px-2 py-1.5 text-right font-bold tabular-nums">
                            {formatBdtPaisa(r.variancePaisa)}
                          </td>
                          <td className="px-2 py-1.5 text-center">
                            <span
                              className={cn(
                                "inline-block rounded-full px-1.5 py-0.5 text-[7.5pt] font-extrabold",
                                pill,
                              )}
                            >
                              {status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                    {isLast && (
                      <tr className="border-t-2 border-[#2563EB] bg-[#E8F1FD] font-black text-[#1E3A5F]">
                        <td className="px-2 py-2" colSpan={4}>
                          Reconciliation Totals ({rows.length} parcels)
                        </td>
                        <td className="px-2 py-2 text-right tabular-nums">
                          {formatBdtPaisa(totalCod)}
                        </td>
                        <td className="px-2 py-2 text-right tabular-nums">
                          {formatBdtPaisa(totalNet)}
                        </td>
                        <td className="px-2 py-2 text-right tabular-nums">
                          {formatBdtPaisa(totalActual)}
                        </td>
                        <td className="px-2 py-2 text-right tabular-nums">
                          {formatBdtPaisa(totalVar)}
                        </td>
                        <td />
                      </tr>
                    )}
                  </tbody>
                </table>

                {isLast && (
                  <div className="exec-avoid-break grid grid-cols-2 gap-8 pt-3 text-[8.5pt]">
                    <div className="rounded-lg border border-slate-300 bg-slate-50/70 p-3 pt-8 font-bold text-slate-700">
                      Prepared By (Accounts)
                    </div>
                    <div className="rounded-lg border border-slate-300 bg-slate-50/70 p-3 pt-8 font-bold text-slate-700">
                      Verified By (Manager)
                    </div>
                  </div>
                )}

                <ExecPrintFooter
                  settings={settings}
                  pageNumber={pageIdx + 1}
                  totalPages={chunks.length}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * 9. Formal Supplier Purchase Order Print Sheet (Portrait A4)
 * Strictly supplier-facing — NEVER includes internal AI PO Guard warnings.
 */
export function PurchaseOrderPrintSheet({
  po,
  settings,
}: {
  po: AdminPurchaseOrderDto | null;
  settings?: AdminSettingsPayload | null;
}) {
  if (!po) return null;
  const brandName =
    settings?.brand?.siteName || settings?.shop_contact?.brandName || "HeFly";
  const totalQty = po.items.reduce((s, it) => s + it.qty, 0);

  return (
    <div
      style={{ padding: "10mm 12mm" }}
      className="hidden print:block bg-white text-slate-900 text-[9pt]"
    >
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <ExecPrintHeader
          title="SUPPLIER PURCHASE ORDER"
          subtitlePill={`STATUS: ${po.status.toUpperCase()}`}
          refLabel="PO"
          refValue={po.poNumber}
          timestampIso={po.createdAt}
          settings={settings}
        />

        <div className="space-y-4 p-5">
          <div className="exec-avoid-break flex flex-wrap justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div>
              <p className="text-[8pt] font-extrabold uppercase tracking-wider text-[#1E3A5F]">
                To Supplier
              </p>
              <p className="mt-0.5 text-sm font-black text-slate-900">
                {po.supplierName}
              </p>
              <p className="text-slate-600">
                {po.supplierPhone || "—"} · {po.supplierAddress || "—"}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[8pt] font-extrabold uppercase tracking-wider text-[#1E3A5F]">
                Expected Delivery
              </p>
              <p className="mt-0.5 font-bold text-slate-900">
                {po.expectedDate
                  ? formatDhakaDateTime(po.expectedDate)
                  : "As Agreed"}
              </p>
            </div>
          </div>

          <table className="exec-table text-left text-[8.5pt]">
            <colgroup>
              <col style={{ width: "18%" }} />
              <col style={{ width: "33%" }} />
              <col style={{ width: "18%" }} />
              <col style={{ width: "8%" }} />
              <col style={{ width: "11%" }} />
              <col style={{ width: "12%" }} />
            </colgroup>
            <thead>
              <tr className="bg-[#1E3A5F] text-[8.5pt] font-bold uppercase tracking-wider text-white">
                <th className="px-2 py-2">SKU</th>
                <th className="px-2 py-2">Product Name</th>
                <th className="px-2 py-2">Size / Color</th>
                <th className="px-2 py-2 text-right">Qty</th>
                <th className="px-2 py-2 text-right">Unit Cost</th>
                <th className="px-2 py-2 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody>
              {po.items.map((it, idx) => (
                <tr
                  key={`${it.sku}-${idx}`}
                  className="border-b border-slate-200 odd:bg-white even:bg-[#F4F7FC]"
                >
                  <td className="px-2 py-1.5 font-mono font-bold text-[#1E3A5F]">
                    {it.sku}
                  </td>
                  <td className="px-2 py-1.5 font-bold text-slate-900">
                    {it.productName}
                  </td>
                  <td className="px-2 py-1.5 text-slate-700">
                    {it.variantLabel}
                  </td>
                  <td className="px-2 py-1.5 text-right font-bold tabular-nums">
                    {it.qty}
                  </td>
                  <td className="px-2 py-1.5 text-right tabular-nums">
                    {formatBdtPaisa(it.unitCost)}
                  </td>
                  <td className="px-2 py-1.5 text-right font-bold tabular-nums">
                    {formatBdtPaisa(it.lineTotal)}
                  </td>
                </tr>
              ))}
              <tr className="border-t-2 border-[#2563EB] bg-[#E8F1FD] font-black text-[#1E3A5F]">
                <td className="px-2 py-2" colSpan={3}>
                  PO Line Totals ({po.items.length} SKUs)
                </td>
                <td className="px-2 py-2 text-right tabular-nums">
                  {totalQty}
                </td>
                <td />
                <td className="px-2 py-2 text-right tabular-nums">
                  {formatBdtPaisa(po.subtotal)}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="exec-avoid-break ml-auto w-64 space-y-1.5 rounded-xl border border-slate-200 bg-[#F4F7FC] p-3 text-right tabular-nums">
            <div className="flex justify-between text-slate-700">
              <span>Subtotal</span>
              <span>{formatBdtPaisa(po.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-700">
              <span>Shipping</span>
              <span>{formatBdtPaisa(po.shippingCost)}</span>
            </div>
            <div className="flex justify-between rounded bg-[#E8F1FD] px-2 py-1 text-xs font-black text-[#1E3A5F]">
              <span>Grand Total</span>
              <span>{formatBdtPaisa(po.grandTotal)}</span>
            </div>
          </div>

          {(po.terms || po.note) && (
            <div className="exec-avoid-break rounded-xl border border-slate-200 bg-slate-50 p-3 text-[8.5pt] text-slate-700">
              {po.terms && (
                <p>
                  <strong className="text-[#1E3A5F]">Terms:</strong> {po.terms}
                </p>
              )}
              {po.note && (
                <p>
                  <strong className="text-[#1E3A5F]">Note:</strong> {po.note}
                </p>
              )}
            </div>
          )}

          <div className="exec-avoid-break grid grid-cols-2 gap-8 pt-6 text-[8.5pt]">
            <div className="rounded-lg border border-slate-300 bg-slate-50/70 p-3 pt-8 font-bold text-slate-700">
              Authorized Signature ({brandName})
            </div>
            <div className="rounded-lg border border-slate-300 bg-slate-50/70 p-3 pt-8 font-bold text-slate-700">
              Supplier Acceptance
            </div>
          </div>

          <ExecPrintFooter
            settings={settings}
            policyNote={`Purchase Order ${po.poNumber}`}
            pageNumber={1}
            totalPages={1}
          />
        </div>
      </div>
    </div>
  );
}

/**
 * 10. Dead Stock & Inventory Valuation Print Sheet (Balanced 2-Page Landscape A4)
 */
export function InventoryValuationPrintSheet({
  report,
  settings,
  aiBrief,
  includeAiBrief = true,
  askAiNote,
  includeAskAiNote = false,
}: {
  report: AdminInventoryValuationDto | null;
  settings?: AdminSettingsPayload | null;
  aiBrief?: AdminAiInventoryBriefDto | null;
  includeAiBrief?: boolean;
  askAiNote?: AdminAiReportAskDto | null;
  includeAskAiNote?: boolean;
}) {
  if (!report) return null;

  const totalRetail = Math.max(1, report.summary.totalRetailValuePaisa);
  const deadVal = report.items
    .filter((i) => i.status === "dead")
    .reduce((s, i) => s + i.stockValuePaisa, 0);
  const slowVal = report.items
    .filter((i) => i.status === "slow")
    .reduce((s, i) => s + i.stockValuePaisa, 0);
  const deadPct = Number(((deadVal / totalRetail) * 100).toFixed(1));
  const slowPct = Number(((slowVal / totalRetail) * 100).toFixed(1));
  const healthyPct = Number(Math.max(0, 100 - deadPct - slowPct).toFixed(1));

  const showAiBrief = Boolean(aiBrief && includeAiBrief);
  const FIRST_PAGE_ROWS = showAiBrief ? 15 : 19;
  const NEXT_PAGE_ROWS = 24;

  const pages: AdminInventoryValuationDto["items"][] = [];
  if (report.items.length === 0) {
    pages.push([]);
  } else {
    pages.push(report.items.slice(0, FIRST_PAGE_ROWS));
    for (let i = FIRST_PAGE_ROWS; i < report.items.length; i += NEXT_PAGE_ROWS) {
      pages.push(report.items.slice(i, i + NEXT_PAGE_ROWS));
    }
  }

  return (
    <div className="hidden print:block bg-white text-slate-900 text-[9pt]">
      {pages.map((chunk, pageIdx) => {
        const isFirst = pageIdx === 0;
        const isLast = pageIdx === pages.length - 1;

        return (
          <div
            key={pageIdx}
            style={{
              padding: "10mm 12mm",
              pageBreakAfter: isLast ? "auto" : "always",
              breakAfter: isLast ? "page" : "auto",
            }}
          >
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <ExecPrintHeader
                title="INVENTORY VALUATION & DEAD STOCK REPORT"
                subtitlePill={`${report.deadDays}D INACTIVITY WINDOW · RETAIL PRICE`}
                refLabel="Total Value"
                refValue={formatBdtPaisa(report.summary.totalRetailValuePaisa)}
                timestampIso={report.generatedAt}
                settings={settings}
                compact={!isFirst}
              />

              <div className="space-y-3 p-4">
                {isFirst && (
                  <>
                    {/* 4 Color-Tinted KPI Cards */}
                    <div className="exec-avoid-break grid grid-cols-4 gap-3">
                      <ExecKpiCard
                        label="Total Stock / SKUs"
                        value={`${report.summary.totalUnits} pcs / ${report.summary.totalSkus} SKUs`}
                        tone="slate"
                      />
                      <ExecKpiCard
                        label="Total Retail Value"
                        value={formatBdtPaisa(
                          report.summary.totalRetailValuePaisa,
                        )}
                        hint="Active Variant Selling Price"
                        tone="navy"
                      />
                      <ExecKpiCard
                        label={`Dead Stock (${report.deadDays}D)`}
                        value={`${report.summary.deadStockSkus} SKUs (${report.summary.deadStockUnits} pcs)`}
                        tone="rose"
                      />
                      <ExecKpiCard
                        label="Dead Stock Capital"
                        value={formatBdtPaisa(
                          report.summary.deadStockValuePaisa,
                        )}
                        hint={`${deadPct}% of total capital`}
                        tone="amber"
                      />
                    </div>

                    {/* Capital Concentration Stacked Bar */}
                    <div className="exec-avoid-break rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[8pt]">
                        <span className="font-extrabold uppercase tracking-wider text-[#1E3A5F]">
                          Capital Concentration Breakdown
                        </span>
                        <div className="flex items-center gap-3 font-bold tabular-nums">
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <span className="size-2 rounded-full bg-emerald-500" />
                            Healthy &amp; Active {healthyPct}%
                          </span>
                          <span className="inline-flex items-center gap-1 text-amber-700">
                            <span className="size-2 rounded-full bg-amber-500" />
                            Slow {slowPct}%
                          </span>
                          <span className="inline-flex items-center gap-1 text-rose-700">
                            <span className="size-2 rounded-full bg-rose-500" />
                            Dead {deadPct}%
                          </span>
                        </div>
                      </div>
                      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full bg-emerald-500"
                          style={{ width: `${healthyPct}%` }}
                        />
                        <div
                          className="h-full bg-amber-500"
                          style={{ width: `${slowPct}%` }}
                        />
                        <div
                          className="h-full bg-rose-500"
                          style={{ width: `${deadPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Compact AI Strategy Brief */}
                    {showAiBrief && aiBrief && (
                      <div className="exec-avoid-break rounded-xl border border-indigo-200 bg-[#F0F7FF] p-2.5 text-[8pt] space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-black uppercase tracking-wider text-[#1E3A5F]">
                            AI Strategy Brief
                          </span>
                          <span className="rounded-full border border-indigo-200 bg-white px-2 py-0.5 text-[7pt] font-bold text-indigo-800">
                            {aiBrief.aiPowered
                              ? "AI Insight · Review before acting"
                              : "Rule-Based Fallback"}
                          </span>
                        </div>
                        <p className="text-slate-800 leading-snug">
                          {aiBrief.executiveSummary}
                        </p>
                      </div>
                    )}
                  </>
                )}

                {/* Fixed-Width Column Table — NO tfoot */}
                <table className="exec-table text-left text-[8.5pt]">
                  <colgroup>
                    <col style={{ width: "10%" }} />
                    <col style={{ width: "13%" }} />
                    <col style={{ width: "25%" }} />
                    <col style={{ width: "13%" }} />
                    <col style={{ width: "6%" }} />
                    <col style={{ width: "7%" }} />
                    <col style={{ width: "9%" }} />
                    <col style={{ width: "8%" }} />
                    <col style={{ width: "9%" }} />
                  </colgroup>
                  <thead>
                    <tr className="bg-[#1E3A5F] text-[8.5pt] font-bold uppercase tracking-wider text-white">
                      <th className="px-2 py-1.5">Status</th>
                      <th className="px-2 py-1.5">SKU</th>
                      <th className="px-2 py-1.5">Product Name</th>
                      <th className="px-2 py-1.5">Size / Color</th>
                      <th className="px-2 py-1.5 text-right">Stock</th>
                      <th className="px-2 py-1.5 text-right">30D</th>
                      <th className="px-2 py-1.5 text-right">Last Sale</th>
                      <th className="px-2 py-1.5 text-right">Price</th>
                      <th className="px-2 py-1.5 text-right">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {chunk.map((item) => {
                      const pillClass =
                        item.status === "dead"
                          ? "border-[#FFE4E6] bg-[#FFE4E6] text-[#BE123C]"
                          : item.status === "slow"
                            ? "border-[#FEF3C7] bg-[#FEF3C7] text-[#B45309]"
                            : item.status === "low_stock"
                              ? "border-[#FFEDD5] bg-[#FFEDD5] text-[#C2410C]"
                              : item.status === "healthy"
                                ? "border-[#D1FAE5] bg-[#D1FAE5] text-[#047857]"
                                : "border-slate-300 bg-slate-200 text-slate-800";

                      return (
                        <tr
                          key={item.variantId}
                          className="border-b border-slate-200 odd:bg-white even:bg-[#F4F7FC]"
                        >
                          <td className="px-2 py-1.5">
                            <span
                              className={cn(
                                "inline-block rounded-full border px-1.5 py-0.5 text-[7pt] font-extrabold uppercase whitespace-nowrap",
                                pillClass,
                              )}
                            >
                              {item.status.replace("_", " ")}
                            </span>
                          </td>
                          <td className="px-2 py-1.5 font-mono text-[8pt] font-bold text-[#1E3A5F]">
                            {item.sku}
                          </td>
                          <td className="px-2 py-1.5 font-bold text-slate-900">
                            {item.productName}
                          </td>
                          <td className="px-2 py-1.5 font-medium text-slate-700">
                            {formatVariantSizeColour(item.size, item.colour)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-bold tabular-nums">
                            {item.currentStock}
                          </td>
                          <td className="px-2 py-1.5 text-right tabular-nums">
                            {item.soldLast30d}
                          </td>
                          <td className="px-2 py-1.5 text-right text-slate-600 tabular-nums">
                            {formatLastSaleLabel(item.daysSinceLastSale)}
                          </td>
                          <td className="px-2 py-1.5 text-right text-slate-700 tabular-nums">
                            {formatBdtPaisa(item.unitSellingPricePaisa)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-bold text-slate-900 tabular-nums">
                            {formatBdtPaisa(item.stockValuePaisa)}
                          </td>
                        </tr>
                      );
                    })}

                    {/* ONE single final Totals row strictly at end of tbody on last page */}
                    {isLast && (
                      <tr className="border-t-2 border-[#2563EB] bg-[#E8F1FD] font-black text-[#1E3A5F]">
                        <td className="px-2 py-2" colSpan={4}>
                          Inventory Valuation Totals ({report.summary.totalSkus}{" "}
                          SKUs)
                        </td>
                        <td className="px-2 py-2 text-right tabular-nums">
                          {report.summary.totalUnits}
                        </td>
                        <td colSpan={3} />
                        <td className="px-2 py-2 text-right tabular-nums">
                          {formatBdtPaisa(report.summary.totalRetailValuePaisa)}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>

                {isLast && includeAskAiNote && (
                  <AskAiPrintNoteBlock note={askAiNote} />
                )}

                {/* 3-Card Bottom Action & Sign-Off Strip on Final Page */}
                {isLast && (
                  <div className="exec-avoid-break grid grid-cols-3 gap-3 pt-1 text-[8pt]">
                    <div className="rounded-lg border border-rose-200 bg-rose-50/60 p-2.5 space-y-0.5">
                      <p className="font-black uppercase text-rose-800">
                        Clearance Target
                      </p>
                      <p className="text-slate-700">
                        {aiBrief?.clearancePlaybook?.[0]
                          ? `${aiBrief.clearancePlaybook[0].productName}: ${aiBrief.clearancePlaybook[0].suggestedDiscountBand}`
                          : `${report.summary.deadStockSkus} dead SKUs (${formatBdtPaisa(report.summary.deadStockValuePaisa)})`}
                      </p>
                    </div>
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-2.5 space-y-0.5">
                      <p className="font-black uppercase text-emerald-800">
                        Restock Focus
                      </p>
                      <p className="text-slate-700">
                        {aiBrief?.restockAlerts?.[0]
                          ? `${aiBrief.restockAlerts[0].sku}: +${aiBrief.restockAlerts[0].suggestedReorderQty} pcs (${aiBrief.restockAlerts[0].daysOfCover ?? "?"}d cover)`
                          : "Monitor fast-moving core sizes"}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-300 bg-slate-50/70 p-2.5 pt-6 font-bold text-slate-700">
                      Prepared &amp; Reviewed Sign-Off
                    </div>
                  </div>
                )}

                <ExecPrintFooter
                  settings={settings}
                  policyNote="Confidential Internal Report · Basis: Active Variant Retail Price"
                  pageNumber={pageIdx + 1}
                  totalPages={pages.length}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * 11. Executive AI Digest Print Sheet (1-Page Portrait A4)
 */
export function AiDigestPrintSheet({
  digest,
  settings,
}: {
  digest: AdminAiDigestDto | null;
  settings?: AdminSettingsPayload | null;
}) {
  if (!digest) return null;

  return (
    <div
      style={{ padding: "10mm 12mm" }}
      className="hidden print:block bg-white text-slate-900 text-[9pt]"
    >
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <ExecPrintHeader
          title="EXECUTIVE AI BRIEFING & RISK DIGEST"
          subtitlePill={
            digest.aiPowered
              ? "AI Insight · Review before acting"
              : "Rule-Based Fallback"
          }
          refLabel="Period"
          refValue={digest.periodLabel}
          timestampIso={digest.generatedAt}
          settings={settings}
        />

        <div className="space-y-3.5 p-4">
          <div className="exec-avoid-break rounded-xl border border-[#1E3A5F]/20 bg-[#F0F7FF] p-3">
            <p className="text-[8pt] font-extrabold uppercase tracking-wider text-[#1E3A5F]">
              Executive Headline
            </p>
            <p className="mt-0.5 text-sm font-black text-slate-900">
              {digest.headline}
            </p>
          </div>

          <div className="exec-avoid-break grid grid-cols-4 gap-3">
            <ExecKpiCard
              label="Total Orders"
              value={String(digest.kpis.ordersCount)}
              hint={`Pending Dispatch: ${digest.kpis.pendingDispatch}`}
              tone="navy"
            />
            <ExecKpiCard
              label="Gross Value"
              value={formatBdtPaisa(digest.kpis.revenuePaisa)}
              tone="slate"
            />
            <ExecKpiCard
              label="Delivered Revenue"
              value={formatBdtPaisa(digest.kpis.deliveredRevenuePaisa)}
              tone="emerald"
            />
            <ExecKpiCard
              label="Risk / Low Stock"
              value={`${digest.kpis.highRiskPending} Risk · ${digest.kpis.lowStockCount} Low`}
              tone="rose"
            />
          </div>

          <div className="exec-avoid-break grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-2.5 space-y-1">
              <p className="text-[8.5pt] font-black uppercase text-emerald-800">
                Highlights
              </p>
              <ul className="list-disc pl-4 space-y-0.5 text-[8pt] text-slate-700">
                {digest.highlights.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-2.5 space-y-1">
              <p className="text-[8.5pt] font-black uppercase text-amber-800">
                Warnings
              </p>
              <ul className="list-disc pl-4 space-y-0.5 text-[8pt] text-slate-700">
                {digest.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-[#1E3A5F]/20 bg-[#F0F7FF] p-2.5 space-y-1">
              <p className="text-[8.5pt] font-black uppercase text-[#1E3A5F]">
                Recommended Actions
              </p>
              <ul className="list-disc pl-4 space-y-0.5 text-[8pt] text-slate-700">
                {digest.recommendedActions.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </div>
          </div>

          {digest.flaggedOrders.length > 0 && (
            <div>
              <p className="mb-1.5 text-[9pt] font-black uppercase tracking-wider text-[#1E3A5F]">
                Flagged High-Risk / Returned Orders (Top 15)
              </p>
              <table className="exec-table text-left text-[8.5pt]">
                <colgroup>
                  <col style={{ width: "13%" }} />
                  <col style={{ width: "26%" }} />
                  <col style={{ width: "13%" }} />
                  <col style={{ width: "8%" }} />
                  <col style={{ width: "27%" }} />
                  <col style={{ width: "13%" }} />
                </colgroup>
                <thead>
                  <tr className="bg-[#1E3A5F] text-[8.5pt] font-bold uppercase tracking-wider text-white">
                    <th className="px-2 py-1.5">Order No</th>
                    <th className="px-2 py-1.5">Customer / Phone</th>
                    <th className="px-2 py-1.5">Status</th>
                    <th className="px-2 py-1.5 text-right">Risk</th>
                    <th className="px-2 py-1.5">Reasons</th>
                    <th className="px-2 py-1.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {digest.flaggedOrders.slice(0, 15).map((ord) => (
                    <tr
                      key={ord.id}
                      className="border-b border-slate-200 odd:bg-white even:bg-[#F4F7FC]"
                    >
                      <td className="px-2 py-1.5 font-bold text-[#1E3A5F]">
                        {ord.orderNumber}
                      </td>
                      <td className="px-2 py-1.5">
                        {ord.customerName} ({ord.phone})
                      </td>
                      <td className="px-2 py-1.5 uppercase">{ord.status}</td>
                      <td className="px-2 py-1.5 text-right font-extrabold text-rose-700 tabular-nums">
                        {ord.riskScore}
                      </td>
                      <td className="px-2 py-1.5 text-slate-600">
                        {ord.riskFlags.join(", ") || "—"}
                      </td>
                      <td className="px-2 py-1.5 text-right font-bold tabular-nums">
                        {formatBdtPaisa(ord.grandTotalPaisa)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <ExecPrintFooter
            settings={settings}
            policyNote={`Executive AI Digest · ${digest.periodLabel}`}
            pageNumber={1}
            totalPages={1}
          />
        </div>
      </div>
    </div>
  );
}
