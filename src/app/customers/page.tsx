"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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
import { Pagination } from "@/components/ui/pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function CustomersContent() {
  const router = useRouter();
  const sp = useSearchParams();
  const qParam = sp.get("q") || "";
  const pageParam = Math.max(1, Number.parseInt(sp.get("page") || "1", 10) || 1);

  const [items, setItems] = useState<AdminCustomerRowDto[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState(qParam);

  const pushQuery = useCallback(
    (next: { q?: string; page?: number }) => {
      const qs = new URLSearchParams(sp.toString());
      if (next.q !== undefined) {
        if (next.q.trim()) qs.set("q", next.q.trim());
        else qs.delete("q");
      }
      if (next.page !== undefined) {
        if (next.page > 1) qs.set("page", String(next.page));
        else qs.delete("page");
      }
      const s = qs.toString();
      router.push(s ? `/customers?${s}` : "/customers");
    },
    [router, sp],
  );

  const fetchCustomers = useCallback(async () => {
    const qs = new URLSearchParams();
    qs.set("page", String(pageParam));
    qs.set("limit", "20");
    if (qParam) qs.set("q", qParam);
    return adminApiFetch<{
      items: AdminCustomerRowDto[];
      meta: PaginationMeta;
    }>(`/customers?${qs.toString()}`);
  }, [pageParam, qParam]);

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
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Directory
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Customers
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {meta.total} registered customers · Server-backed order totals
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            pushQuery({ q: searchInput, page: 1 });
          }}
          className="flex w-full sm:w-auto gap-2"
        >
          <div className="relative flex-1 sm:w-72">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-400"
              strokeWidth={1.9}
            />
            <Input
              placeholder="Name, email, or phone..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9"
            />
          </div>
          <Button type="submit" variant="outline">
            Search
          </Button>
        </form>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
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

      <Pagination
        page={meta.page}
        limit={meta.limit}
        total={meta.total}
        totalPages={meta.totalPages}
        onPageChange={(targetPage) => pushQuery({ page: targetPage })}
      />
    </div>
  );
}

export default function CustomersPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-muted-foreground">
          Loading customers...
        </div>
      }
    >
      <CustomersContent />
    </Suspense>
  );
}
