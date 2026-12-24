"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Loader2, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { CustomerAddressesManager } from "@/components/admin/customer-addresses-manager";
import { OrderStatusPill } from "@/components/admin/status-badge";
import { Badge } from "@/components/ui/badge";
import { AdminApiError, adminApiFetch } from "@/lib/api";
import { formatBdtPaisa, type AdminCustomerDetailDto } from "@/lib/contracts";

export default function CustomerDetailPage() {
  const params = useParams<{ id: string }>();
  const rawId = params?.id ? decodeURIComponent(params.id) : "";

  const [customer, setCustomer] = useState<AdminCustomerDetailDto | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchCustomer = useCallback(async () => {
    if (!rawId) return null;
    return adminApiFetch<AdminCustomerDetailDto>(
      `/customers/${encodeURIComponent(rawId)}`,
    );
  }, [rawId]);

  const reloadCustomer = useCallback(async () => {
    const data = await fetchCustomer();
    if (data) setCustomer(data);
  }, [fetchCustomer]);

  useEffect(() => {
    let active = true;
    fetchCustomer()
      .then((data) => {
        if (active && data) setCustomer(data);
      })
      .catch((err) => {
        if (active) {
          toast.error(
            err instanceof AdminApiError
              ? err.message
              : "Failed to load customer.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchCustomer]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-xs text-muted-foreground gap-2">
        <Loader2 className="size-4 animate-spin" strokeWidth={2} />
        <span>Loading customer profile...</span>
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3 shadow-sm">
        <p className="text-sm font-bold">Customer not found</p>
        <Link
          href="/customers"
          className="inline-flex h-9 items-center rounded-xl border border-slate-200 px-4 text-xs font-bold uppercase hover:bg-slate-50"
        >
          Back to Customers
        </Link>
      </div>
    );
  }

  const totalSpentPaisa = customer.orders
    .filter((o) => o.status !== "cancelled" && o.status !== "returned")
    .reduce((sum, o) => sum + o.grandTotal, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link
            href="/customers"
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-muted-foreground hover:text-foreground mb-1"
          >
            <ArrowLeft className="size-3.5" strokeWidth={1.9} />
            Customers
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-extrabold uppercase tracking-tight">
              {customer.name}
            </h1>
            {customer.isGuest ? (
              <Badge variant="outline">Guest Checkout Profile</Badge>
            ) : customer.emailVerifiedAt ? (
              <Badge variant="outline">
                <UserCheck className="size-3" strokeWidth={1.9} />
                Verified
              </Badge>
            ) : (
              <Badge variant="outline">Unverified</Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            {customer.email ? `${customer.email} · ` : ""}First seen{" "}
            {new Date(customer.createdAt).toLocaleDateString()}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-2 text-xs">
            <h2 className="font-bold text-slate-900 border-b border-slate-100 pb-2">
              Profile Summary
            </h2>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Phone</span>
              <strong className="tabular-nums">{customer.phone || "—"}</strong>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Preferred Size</span>
              <strong className="uppercase">
                {customer.preferredSize || "—"}
              </strong>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Total Orders</span>
              <strong className="tabular-nums">{customer.orders.length}</strong>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Net Spent</span>
              <strong className="tabular-nums">
                {formatBdtPaisa(totalSpentPaisa)}
              </strong>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <CustomerAddressesManager
              customerKey={customer.customerKey}
              customerName={customer.name}
              defaultPhone={customer.phone}
              addresses={customer.addresses}
              onChanged={reloadCustomer}
            />
          </div>
        </section>

        <section className="lg:col-span-7 rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden self-start">
          <div className="border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-bold text-slate-900">
              Order History ({customer.orders.length})
            </h2>
          </div>

          {customer.orders.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              This customer has not placed any orders yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {customer.orders.map((order) => (
                <Link
                  key={order.id}
                  href={`/orders/${order.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      {order.orderNumber}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {new Date(order.createdAt).toLocaleString()} ·{" "}
                      {order.paymentMethod.replace("_", " ").toUpperCase()}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <OrderStatusPill status={order.status} />
                    <strong className="tabular-nums text-sm text-slate-900">
                      {formatBdtPaisa(order.grandTotal)}
                    </strong>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
