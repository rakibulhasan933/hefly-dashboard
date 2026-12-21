"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Loader2, MapPin, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { AdminApiError, adminApiFetch } from "@/lib/api";
import { formatBdtPaisa, type AdminCustomerDetailDto } from "@/lib/contracts";
import { Badge } from "@/components/ui/badge";

export default function CustomerDetailPage() {
  const params = useParams<{ id: string }>();
  const customerId = params?.id;

  const [customer, setCustomer] = useState<AdminCustomerDetailDto | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchCustomer = useCallback(async () => {
    if (!customerId) return null;
    return adminApiFetch<AdminCustomerDetailDto>(`/customers/${customerId}`);
  }, [customerId]);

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
      <div className="border border-border bg-white p-8 text-center space-y-3">
        <p className="text-sm font-bold">Customer not found</p>
        <Link
          href="/customers"
          className="inline-flex h-9 items-center border border-border px-4 text-xs font-bold uppercase"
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
            {customer.emailVerifiedAt ? (
              <Badge variant="outline">
                <UserCheck className="size-3" strokeWidth={1.9} />
                Verified
              </Badge>
            ) : (
              <Badge variant="outline">Unverified</Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            {customer.email} · Joined{" "}
            {new Date(customer.createdAt).toLocaleDateString()}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="lg:col-span-4 space-y-4">
          <div className="border border-border bg-white p-4 space-y-2 text-xs">
            <h2 className="font-extrabold uppercase tracking-wider border-b border-border pb-2">
              Profile Summary
            </h2>
            <div className="flex justify-between py-1">
              <span className="text-muted-foreground">Phone</span>
              <strong>{customer.phone || "—"}</strong>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-muted-foreground">Preferred Size</span>
              <strong className="uppercase">
                {customer.preferredSize || "—"}
              </strong>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-muted-foreground">Total Orders</span>
              <strong className="tabular-nums">{customer.orders.length}</strong>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-muted-foreground">Net Spent</span>
              <strong className="tabular-nums">
                {formatBdtPaisa(totalSpentPaisa)}
              </strong>
            </div>
            <div className="border-t border-border pt-2 space-y-1 text-[11px] text-muted-foreground">
              <p>
                Order Email:{" "}
                <strong>{customer.notificationPrefs?.orderEmail ? "On" : "Off"}</strong>
              </p>
              <p>
                Promo Email:{" "}
                <strong>{customer.notificationPrefs?.promoEmail ? "On" : "Off"}</strong>
              </p>
              <p>
                SMS Updates:{" "}
                <strong>{customer.notificationPrefs?.smsUpdates ? "On" : "Off"}</strong>
              </p>
            </div>
          </div>

          <div className="border border-border bg-white p-4 space-y-3 text-xs">
            <h2 className="font-extrabold uppercase tracking-wider border-b border-border pb-2">
              Saved Addresses ({customer.addresses.length})
            </h2>
            {customer.addresses.length === 0 ? (
              <p className="text-muted-foreground">No saved addresses.</p>
            ) : (
              <div className="space-y-2">
                {customer.addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="border border-border p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-bold uppercase">
                        <MapPin className="size-3" strokeWidth={1.9} />
                        {addr.label}
                      </span>
                      {addr.isDefault && <Badge variant="outline">Default</Badge>}
                    </div>
                    <p className="font-semibold">
                      {addr.recipientName} · {addr.phone}
                    </p>
                    <p className="text-muted-foreground">
                      {addr.addressLine}, {addr.area}, {addr.district} (
                      {addr.zone === "inside_dhaka"
                        ? "Inside Dhaka"
                        : "Outside Dhaka"}
                      )
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="lg:col-span-8 border border-border bg-white">
          <div className="border-b border-border px-4 py-3">
            <h2 className="text-xs font-extrabold uppercase tracking-wider">
              Order History ({customer.orders.length})
            </h2>
          </div>

          {customer.orders.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              This customer has not placed any orders yet.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {customer.orders.map((order) => (
                <Link
                  key={order.id}
                  href={`/orders/${order.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-muted/30 text-xs"
                >
                  <div>
                    <p className="font-extrabold">{order.orderNumber}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {new Date(order.createdAt).toLocaleString()} ·{" "}
                      {order.paymentMethod.replace("_", " ").toUpperCase()}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant="outline" className="uppercase">
                      {order.status.replace("_", " ")}
                    </Badge>
                    <strong className="tabular-nums text-sm">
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
