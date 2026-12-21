"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Loader2, Search, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { AdminApiError, adminApiFetch } from "@/lib/api";
import {
  formatBdtPaisa,
  type AdminCustomerRowDto,
  type PaginationMeta,
} from "@/lib/contracts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function CustomersPage() {
  const [items, setItems] = useState<AdminCustomerRowDto[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);

  const fetchCustomers = useCallback(async () => {
    const sp = new URLSearchParams();
    sp.set("page", String(page));
    sp.set("limit", "20");
    if (q.trim()) sp.set("q", q.trim());
    return adminApiFetch<{
      items: AdminCustomerRowDto[];
      meta: PaginationMeta;
    }>(`/customers?${sp.toString()}`);
  }, [page, q]);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchCustomers();
      setItems(res.items);
      setMeta(res.meta);
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Failed to load customers.",
      );
    } finally {
      setLoading(false);
    }
  }, [fetchCustomers]);

  useEffect(() => {
    let active = true;
    fetchCustomers()
      .then((res) => {
        if (active) {
          setItems(res.items);
          setMeta(res.meta);
        }
      })
      .catch((err) => {
        if (active) {
          toast.error(
            err instanceof AdminApiError
              ? err.message
              : "Failed to load customers.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchCustomers]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold uppercase tracking-tight">
            Customers
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {meta.total} registered customers · Server-backed order totals
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            void loadCustomers();
          }}
          className="flex w-full sm:w-auto gap-2"
        >
          <div className="relative flex-1 sm:w-72">
            <Search
              className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground"
              strokeWidth={1.9}
            />
            <Input
              placeholder="Name, email, or phone..."
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              className="pl-8"
            />
          </div>
          <Button type="submit" variant="outline">
            Search
          </Button>
        </form>
      </div>

      <div className="border border-border bg-white">
        {loading ? (
          <div className="flex items-center justify-center py-12 text-xs text-muted-foreground gap-2">
            <Loader2 className="size-4 animate-spin" strokeWidth={2} />
            <span>Loading customers...</span>
          </div>
        ) : items.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">
            No customers match this search.
          </div>
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Size</TableHead>
                    <TableHead className="text-right">Orders</TableHead>
                    <TableHead className="text-right">Total Spent</TableHead>
                    <TableHead className="text-right">Joined</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>
                        <Link
                          href={`/customers/${c.id}`}
                          className="font-bold hover:underline"
                        >
                          {c.name}
                        </Link>
                        <p className="text-[11px] text-muted-foreground">
                          {c.email}
                        </p>
                      </TableCell>
                      <TableCell className="text-xs">
                        {c.phone || "—"}
                      </TableCell>
                      <TableCell>
                        {c.emailVerifiedAt ? (
                          <Badge variant="outline">
                            <UserCheck className="size-3" strokeWidth={1.9} />
                            Verified
                          </Badge>
                        ) : (
                          <Badge variant="outline">Unverified</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-xs uppercase">
                        {c.preferredSize || "—"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums font-bold">
                        {c.orderCount}
                      </TableCell>
                      <TableCell className="text-right tabular-nums font-bold">
                        {formatBdtPaisa(c.totalSpentPaisa)}
                      </TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground tabular-nums">
                        {new Date(c.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <Link
                          href={`/customers/${c.id}`}
                          className="inline-flex h-8 items-center border border-border px-2.5 text-[11px] font-bold uppercase hover:bg-muted"
                        >
                          View
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="divide-y divide-border md:hidden">
              {items.map((c) => (
                <Link
                  key={c.id}
                  href={`/customers/${c.id}`}
                  className="block p-3 hover:bg-muted/30 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm">{c.name}</p>
                      <p className="text-xs text-muted-foreground">{c.email}</p>
                    </div>
                    <Badge variant="outline">
                      {c.emailVerifiedAt ? "Verified" : "Unverified"}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="text-muted-foreground">
                      {c.phone || "No phone"} · {c.orderCount} orders
                    </span>
                    <strong className="tabular-nums">
                      {formatBdtPaisa(c.totalSpentPaisa)}
                    </strong>
                  </div>
                </Link>
              ))}
            </div>
          </>
        )}
      </div>

      {meta.totalPages > 1 && (
        <div className="flex items-center justify-between border border-border bg-white px-4 py-2.5 text-xs">
          <span className="text-muted-foreground">
            Page {meta.page} of {meta.totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
