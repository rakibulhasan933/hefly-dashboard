"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { ImageUploader } from "@/components/admin/image-uploader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { AdminApiError, adminApiFetch } from "@/lib/api";
import type { AdminCategoryDto } from "@/lib/contracts";

const categoryFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  slug: z.string().trim().max(120).optional(),
  imageUrl: z.string().trim().max(500).optional(),
  sortOrder: z.coerce.number().int().min(0),
  isActive: z.boolean(),
});
type CategoryFormValues = z.infer<typeof categoryFormSchema>;

export default function AdminCategoriesPage() {
  const [categories, setCategories] = React.useState<AdminCategoryDto[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<AdminCategoryDto | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema) as never,
    defaultValues: {
      name: "",
      slug: "",
      imageUrl: "",
      sortOrder: 0,
      isActive: true,
    },
  });

  const loadCategories = React.useCallback(async () => {
    setLoading(true);
    try {
      const list = await adminApiFetch<AdminCategoryDto[]>("/categories");
      setCategories(Array.isArray(list) ? list : []);
    } catch (err) {
      const msg =
        err instanceof AdminApiError
          ? err.message
          : "Could not load categories.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const openCreate = () => {
    setEditing(null);
    form.reset({
      name: "",
      slug: "",
      imageUrl: "",
      sortOrder: categories.length + 1,
      isActive: true,
    });
    setDialogOpen(true);
  };

  const openEdit = (cat: AdminCategoryDto) => {
    setEditing(cat);
    form.reset({
      name: cat.name,
      slug: cat.slug,
      imageUrl: cat.imageUrl || "",
      sortOrder: cat.sortOrder,
      isActive: cat.isActive,
    });
    setDialogOpen(true);
  };

  const onSubmit = async (values: CategoryFormValues) => {
    const payload = {
      name: values.name,
      slug: values.slug?.trim() ? values.slug.trim() : undefined,
      imageUrl: values.imageUrl?.trim() ? values.imageUrl.trim() : null,
      sortOrder: values.sortOrder,
      isActive: values.isActive,
    };

    try {
      if (editing) {
        await adminApiFetch(`/categories/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        toast.success("Category updated.");
      } else {
        await adminApiFetch("/categories", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success("Category created.");
      }
      setDialogOpen(false);
      void loadCategories();
    } catch (err) {
      const msg =
        err instanceof AdminApiError ? err.message : "Could not save category.";
      toast.error(msg);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await adminApiFetch(`/categories/${id}`, { method: "DELETE" });
      toast.success("Category deleted.");
      void loadCategories();
    } catch (err) {
      const msg =
        err instanceof AdminApiError
          ? err.message
          : "Could not delete category.";
      toast.error(msg);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Catalog
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Categories ({categories.length})
          </h1>
        </div>
        <Button type="button" onClick={openCreate}>
          <Plus className="size-4" strokeWidth={1.9} />
          <span>Add Category</span>
        </Button>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center gap-2 p-8 justify-center text-sm text-slate-500">
            <Loader2 className="size-4 animate-spin text-indigo-600" strokeWidth={2} />
            <span>Loading categories...</span>
          </div>
        ) : categories.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No categories created yet.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Slug</TableHead>
                <TableHead>Order</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {categories.map((cat) => (
                <TableRow key={cat.id}>
                  <TableCell className="font-bold text-slate-900">
                    <div className="flex items-center gap-2.5">
                      {cat.imageUrl && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={cat.imageUrl}
                          alt={cat.name}
                          className="size-9 rounded-lg border border-slate-200 object-cover"
                        />
                      )}
                      <span>{cat.name}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {cat.slug}
                  </TableCell>
                  <TableCell className="tabular-nums">{cat.sortOrder}</TableCell>
                  <TableCell>
                    <Badge variant={cat.isActive ? "success" : "secondary"}>
                      {cat.isActive ? "Active" : "Hidden"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right space-x-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => openEdit(cat)}
                    >
                      <Pencil className="size-3" strokeWidth={1.9} />
                      <span>Edit</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      disabled={deletingId === cat.id}
                      onClick={() => handleDelete(cat.id)}
                      className="text-destructive hover:text-destructive"
                    >
                      {deletingId === cat.id ? (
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing ? `Edit ${editing.name}` : "New Category"}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="cat-name">Name *</Label>
                <Input
                  id="cat-name"
                  className="mt-1.5"
                  {...form.register("name")}
                />
                {form.formState.errors.name && (
                  <p className="mt-1 text-xs text-destructive">
                    {form.formState.errors.name.message}
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="cat-slug">Slug (optional)</Label>
                <Input
                  id="cat-slug"
                  placeholder="auto-generated"
                  className="mt-1.5"
                  {...form.register("slug")}
                />
              </div>
            </div>

            <ImageUploader
              folder="categories"
              label="Category Image"
              value={form.watch("imageUrl") || ""}
              onChange={(url) => form.setValue("imageUrl", url)}
            />

            <div className="grid grid-cols-2 gap-3 items-center">
              <div>
                <Label htmlFor="cat-sort">Sort Order</Label>
                <Input
                  id="cat-sort"
                  type="number"
                  className="mt-1.5"
                  {...form.register("sortOrder")}
                />
              </div>
              <label className="mt-5 flex min-h-9 cursor-pointer items-center gap-2 text-xs font-bold uppercase">
                <Checkbox
                  checked={form.watch("isActive")}
                  onCheckedChange={(checked) =>
                    form.setValue("isActive", Boolean(checked))
                  }
                />
                <span>Active</span>
              </label>
            </div>

            <div className="flex gap-2">
              <Button
                type="submit"
                disabled={form.formState.isSubmitting}
                className="flex-1"
              >
                {form.formState.isSubmitting && (
                  <Loader2 className="size-4 animate-spin" strokeWidth={2} />
                )}
                <span>{editing ? "Save Changes" : "Create Category"}</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
