"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { ProductEditor } from "@/components/admin/product-editor";
import { AdminApiError, adminApiFetch } from "@/lib/api";
import type { AdminProductDto } from "@/lib/contracts";

export default function EditProductPage() {
  const params = useParams<{ id: string }>();
  const [product, setProduct] = React.useState<AdminProductDto | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    adminApiFetch<AdminProductDto>(`/products/${params.id}`)
      .then((data) => {
        if (active) setProduct(data);
      })
      .catch((err) => {
        if (!active) return;
        const msg =
          err instanceof AdminApiError ? err.message : "Product not found.";
        toast.error(msg);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.id]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 border border-border bg-white p-6 text-sm">
        <Loader2 className="size-4 animate-spin" strokeWidth={2} />
        <span>Loading product...</span>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="border border-border bg-white p-6 text-sm text-destructive">
        Product could not be loaded.
      </div>
    );
  }

  return <ProductEditor initialProduct={product} />;
}
