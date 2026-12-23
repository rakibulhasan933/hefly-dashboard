"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AdminApiError, adminApiFetch } from "@/lib/api";
import {
  formatBdtPaisa,
  type AdminProductsReportDto,
  type AdminSalesReportDto,
} from "@/lib/contracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function defaultRange() {
  const to = new Date();
  const from = new Date(to.getTime() - 29 * 86400000);
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  return { from: fmt(from), to: fmt(to) };
}

export default function ReportsPage() {
  const initial = defaultRange();
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [sales, setSales] = useState<AdminSalesReportDto | null>(null);
  const [products, setProducts] = useState<AdminProductsReportDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState<"sales" | "products" | null>(
    null,
  );

  const fetchReports = useCallback(async () => {
    const qs = `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    const [salesRes, prodRes] = await Promise.all([
      adminApiFetch<AdminSalesReportDto>(`/reports/sales?${qs}`),
      adminApiFetch<AdminProductsReportDto>(`/reports/products?${qs}`),
    ]);
    return { salesRes, prodRes };
  }, [from, to]);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const { salesRes, prodRes } = await fetchReports();
      setSales(salesRes);
      setProducts(prodRes);
    } catch (err) {
      toast.error(
        err instanceof AdminApiError ? err.message : "Failed to load reports.",
      );
    } finally {
      setLoading(false);
    }
  }, [fetchReports]);

  useEffect(() => {
    let active = true;
    fetchReports()
      .then(({ salesRes, prodRes }) => {
        if (active) {
          setSales(salesRes);
          setProducts(prodRes);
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
  }, [fetchReports]);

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
      toast.error(
        err instanceof Error ? err.message : "Failed to export CSV.",
      );
    } finally {
      setDownloading(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Exports
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Sales &amp; Product Reports
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Excludes cancelled and returned orders
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadReports();
          }}
          className="flex flex-wrap items-end gap-2"
        >
          <div>
            <Label htmlFor="rep-from">From</Label>
            <Input
              id="rep-from"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="rep-to">To</Label>
            <Input
              id="rep-to"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="mt-1"
            />
          </div>
          <Button type="submit" disabled={loading}>
            Apply
          </Button>
        </form>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white flex items-center justify-center py-12 text-xs text-slate-500 gap-2 shadow-sm">
          <Loader2 className="size-4 animate-spin text-indigo-600" strokeWidth={2} />
          <span>Generating reports...</span>
        </div>
      ) : (
        <>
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
            <section className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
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
                    <Loader2 className="size-3.5 animate-spin" strokeWidth={2} />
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
                        <TableCell className="tabular-nums font-bold">
                          {r.date}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {r.orderCount}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatBdtPaisa(r.subtotalPaisa)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums font-bold">
                          {formatBdtPaisa(r.grandTotalPaisa)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </section>

            {/* Product Sales */}
            <section className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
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
                    <Loader2 className="size-3.5 animate-spin" strokeWidth={2} />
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
                        <TableCell className="text-right tabular-nums font-bold">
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
    </div>
  );
}
