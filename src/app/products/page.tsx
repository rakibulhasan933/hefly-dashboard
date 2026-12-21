"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AdminApiError, adminApiFetch } from "@/lib/api";
import {
  formatBdtPaisa,
  PRODUCT_STATUSES,
  type AdminProductDto,
  type PaginationMeta,
} from "@/lib/contracts";

function ProductsContent() {
  const router = useRouter();
  const sp = useSearchParams();

  const qParam = sp.get("q") || "";
  const statusParam = sp.get("status") || "all";
  const pageParam = Math.max(1, Number.parseInt(sp.get("page") || "1", 10) || 1);

  const [searchInput, setSearchInput] = React.useState(qParam);
  const [products, setProducts] = React.useState<AdminProductDto[]>([]);
  const [meta, setMeta] = React.useState<PaginationMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = React.useState(true);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const queryProducts = React.useCallback(async () => {
    const qs = new URLSearchParams();
    if (qParam) qs.set("q", qParam);
    if (statusParam !== "all") qs.set("status", statusParam);
    qs.set("page", String(pageParam));
    qs.set("limit", "20");
    return adminApiFetch<{
      items: AdminProductDto[];
      meta: PaginationMeta;
    }>(`/products?${qs.toString()}`);
  }, [qParam, statusParam, pageParam]);

  const loadProducts = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await queryProducts();
      setProducts(res.items ?? []);
      setMeta(res.meta);
    } catch (err) {
      const msg =
        err instanceof AdminApiError ? err.message : "Could not load products.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [queryProducts]);

  React.useEffect(() => {
    let active = true;
    queryProducts()
      .then((res) => {
        if (active) {
          setProducts(res.items ?? []);
          setMeta(res.meta);
        }
      })
      .catch((err) => {
        if (active) {
          const msg =
            err instanceof AdminApiError
              ? err.message
              : "Could not load products.";
          toast.error(msg);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [queryProducts]);

  const pushFilter = (patch: {
    q?: string;
    status?: string;
    page?: number;
  }) => {
    const qs = new URLSearchParams();
    const nextQ = patch.q ?? qParam;
    const nextSt = patch.status ?? statusParam;
    const nextPage = patch.page ?? 1;
    if (nextQ.trim()) qs.set("q", nextQ.trim());
    if (nextSt !== "all") qs.set("status", nextSt);
    if (nextPage > 1) qs.set("page", String(nextPage));
    const str = qs.toString();
    router.push(str ? `/products?${str}` : "/products");
  };

  const handleDelete = async (id: string, name: string) => {
    setDeletingId(id);
    try {
      await adminApiFetch(`/products/${id}`, { method: "DELETE" });
      toast.success(`Deleted ${name}.`);
      void loadProducts();
    } catch (err) {
      const msg =
        err instanceof AdminApiError
          ? err.message
          : "Could not delete product.";
      toast.error(msg);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Catalog
          </p>
          <h1 className="text-2xl font-black uppercase tracking-tight">
            Products ({meta.total})
          </h1>
        </div>

        <Button render={<Link href="/products/new" />}>
          <Plus className="size-4" strokeWidth={1.9} />
          <span>New Product</span>
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3 border border-border bg-white p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            pushFilter({ q: searchInput, page: 1 });
          }}
          className="flex flex-1 min-w-60 gap-2 max-w-md"
        >
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground"
              strokeWidth={1.9}
            />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search products by name"
              className="pl-9"
            />
          </div>
          <Button type="submit">Search</Button>
        </form>

        <Select
          value={statusParam}
          onValueChange={(v) => pushFilter({ status: v || "all", page: 1 })}
        >
          <SelectTrigger className="w-40" aria-label="Filter by status">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {PRODUCT_STATUSES.map((st) => (
              <SelectItem key={st} value={st}>
                {st.toUpperCase()}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="border border-border bg-white">
        {loading ? (
          <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" strokeWidth={2} />
            <span>Loading products...</span>
          </div>
        ) : products.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            No products found.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Tags</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map((product) => (
                <TableRow key={product.id}>
                  <TableCell>
                    <Link
                      href={`/products/${product.id}`}
                      className="font-bold hover:underline"
                    >
                      {product.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {product.slug}
                    </p>
                  </TableCell>
                  <TableCell className="font-bold tabular-nums">
                    {formatBdtPaisa(product.basePrice)}
                    {product.compareAtPrice && (
                      <span className="ml-2 text-xs font-normal text-muted-foreground line-through">
                        {formatBdtPaisa(product.compareAtPrice)}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        product.status === "active" ? "success" : "secondary"
                      }
                    >
                      {product.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="space-x-1">
                    {product.isNewArrival && <Badge variant="outline">New</Badge>}
                    {product.isBestSeller && (
                      <Badge variant="outline">Best</Badge>
                    )}
                    {product.isHotDeal && (
                      <Badge variant="destructive">Deal</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right space-x-1.5">
                    <Button
                      variant="outline"
                      size="xs"
                      render={<Link href={`/products/${product.id}`} />}
                    >
                      <Pencil className="size-3" strokeWidth={1.9} />
                      <span>Edit</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      disabled={deletingId === product.id}
                      onClick={() => handleDelete(product.id, product.name)}
                      className="text-destructive hover:text-destructive"
                    >
                      {deletingId === product.id ? (
                        <Loader2
                          className="size-3 animate-spin"
                          strokeWidth={2}
                        />
                      ) : (
                        <Trash2 className="size-3" strokeWidth={1.9} />
                      )}
                      <span>Delete</span>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {meta.totalPages > 1 && (
        <div className="flex items-center justify-between border border-border bg-white p-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={meta.page <= 1}
            onClick={() => pushFilter({ page: meta.page - 1 })}
          >
            <ChevronLeft className="size-4" strokeWidth={1.9} />
            <span>Previous</span>
          </Button>
          <span className="text-xs font-bold uppercase tabular-nums">
            Page {meta.page} of {meta.totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={meta.page >= meta.totalPages}
            onClick={() => pushFilter({ page: meta.page + 1 })}
          >
            <span>Next</span>
            <ChevronRight className="size-4" strokeWidth={1.9} />
          </Button>
        </div>
      )}
    </div>
  );
}

export default function AdminProductsPage() {
  return (
    <React.Suspense
      fallback={
        <div className="p-6 text-sm text-muted-foreground">
          Loading products...
        </div>
      }
    >
      <ProductsContent />
    </React.Suspense>
  );
}
