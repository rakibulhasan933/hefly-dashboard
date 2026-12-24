"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CheckCircle2,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Star,
  Trash2,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AdminApiError, adminApiFetch } from "@/lib/api";
import {
  BD_PHONE_REGEX,
  type AdminCustomerAddressDto,
  type DeliveryZone,
} from "@/lib/contracts";
import { cn } from "@/lib/utils";

const addressFormSchema = z.object({
  label: z.string().trim().min(1, "Label is required").max(40),
  recipientName: z
    .string()
    .trim()
    .min(2, "Recipient name is required")
    .max(120),
  recipientPhone: z
    .string()
    .trim()
    .regex(BD_PHONE_REGEX, "Enter a valid BD mobile number (01XXXXXXXXX)"),
  address: z.string().trim().min(4, "Full address is required").max(400),
  zone: z.enum(["inside_dhaka", "outside_dhaka"]),
  isDefault: z.boolean(),
});

type AddressFormValues = z.infer<typeof addressFormSchema>;

const PRESET_LABELS = ["Home", "Office", "Other", "Saved"] as const;

export function CustomerAddressesManager({
  customerKey,
  customerName,
  defaultPhone,
  addresses,
  onChanged,
}: {
  customerKey: string;
  customerName: string;
  defaultPhone?: string | null;
  addresses: AdminCustomerAddressDto[];
  onChanged: () => Promise<void> | void;
}) {
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<AdminCustomerAddressDto | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] =
    React.useState<AdminCustomerAddressDto | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const form = useForm<AddressFormValues>({
    resolver: zodResolver(addressFormSchema),
    defaultValues: {
      label: "Home",
      recipientName: customerName || "",
      recipientPhone: defaultPhone || "",
      address: "",
      zone: "inside_dhaka",
      isDefault: addresses.length === 0,
    },
  });

  const watchedLabel = form.watch("label");
  const watchedZone = form.watch("zone");
  const watchedDefault = form.watch("isDefault");

  const openAddModal = () => {
    setEditing(null);
    form.reset({
      label: "Home",
      recipientName: customerName || "",
      recipientPhone: defaultPhone || "",
      address: "",
      zone: "inside_dhaka",
      isDefault: addresses.length === 0,
    });
    setModalOpen(true);
  };

  const openEditModal = (addr: AdminCustomerAddressDto) => {
    setEditing(addr);
    form.reset({
      label: addr.label === "Order" ? "Saved" : addr.label,
      recipientName: addr.recipientName,
      recipientPhone: addr.recipientPhone || addr.phone,
      address: addr.addressLine || addr.address,
      zone: addr.zone,
      isDefault: addr.isDefault,
    });
    setModalOpen(true);
  };

  const handleSave = async (values: AddressFormValues) => {
    const encodedKey = encodeURIComponent(customerKey);
    try {
      if (editing) {
        await adminApiFetch<AdminCustomerAddressDto>(
          `/customers/${encodedKey}/addresses/${encodeURIComponent(editing.id)}`,
          {
            method: "PATCH",
            body: JSON.stringify(values),
          },
        );
        toast.success("Customer address updated.");
      } else {
        await adminApiFetch<AdminCustomerAddressDto>(
          `/customers/${encodedKey}/addresses`,
          {
            method: "POST",
            body: JSON.stringify(values),
          },
        );
        toast.success("Customer address added.");
      }
      setModalOpen(false);
      await onChanged();
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Failed to save customer address.",
      );
    }
  };

  const handleSetDefault = async (addr: AdminCustomerAddressDto) => {
    setBusyId(addr.id);
    try {
      await adminApiFetch<AdminCustomerAddressDto>(
        `/customers/${encodeURIComponent(customerKey)}/addresses/${encodeURIComponent(addr.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({ isDefault: true }),
        },
      );
      toast.success("Default address updated.");
      await onChanged();
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Failed to update default address.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await adminApiFetch<{ deleted: boolean }>(
        `/customers/${encodeURIComponent(customerKey)}/addresses/${encodeURIComponent(deleteTarget.id)}`,
        { method: "DELETE" },
      );
      toast.success("Address deleted from customer profile.");
      setDeleteTarget(null);
      await onChanged();
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Failed to delete customer address.",
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900">
            Addresses ({addresses.length})
          </h3>
          <p className="text-[11px] text-slate-500">
            Removing an address hides it from customer profile only — past order
            invoices remain intact.
          </p>
        </div>
        <Button type="button" size="sm" onClick={openAddModal}>
          <Plus className="size-3.5" strokeWidth={2} />
          <span>Add Address</span>
        </Button>
      </div>

      {addresses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center space-y-2.5">
          <MapPin
            className="mx-auto size-6 text-slate-400"
            strokeWidth={1.75}
          />
          <p className="text-xs font-semibold text-slate-700">
            No active addresses saved for this customer.
          </p>
          <Button type="button" size="sm" variant="outline" onClick={openAddModal}>
            <Plus className="size-3.5" strokeWidth={2} />
            <span>Add First Address</span>
          </Button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {addresses.map((addr) => {
            const isInside = addr.zone === "inside_dhaka";
            return (
              <div
                key={addr.id}
                className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-800">
                      <MapPin className="size-3" strokeWidth={2} />
                      {addr.label}
                    </span>
                    {addr.isDefault && (
                      <Badge
                        variant="outline"
                        className="border-emerald-200 bg-emerald-50 text-emerald-700"
                      >
                        <CheckCircle2 className="size-3" strokeWidth={2} />
                        Default
                      </Badge>
                    )}
                    <Badge
                      variant="outline"
                      className={
                        isInside
                          ? "border-sky-200 bg-sky-50 text-sky-800"
                          : "border-amber-200 bg-amber-50 text-amber-800"
                      }
                    >
                      {addr.zoneLabel}
                    </Badge>
                    {addr.source === "order" && (
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                        From Order
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {!addr.isDefault && (
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={busyId === addr.id}
                        onClick={() => void handleSetDefault(addr)}
                      >
                        {busyId === addr.id ? (
                          <Loader2 className="size-3 animate-spin" />
                        ) : (
                          <Star className="size-3" strokeWidth={1.9} />
                        )}
                        <span>Set Default</span>
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => openEditModal(addr)}
                    >
                      <Pencil className="size-3" strokeWidth={1.9} />
                      <span>Edit</span>
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => setDeleteTarget(addr)}
                      className="border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                    >
                      <Trash2 className="size-3" strokeWidth={1.9} />
                      <span>Delete</span>
                    </Button>
                  </div>
                </div>

                <div className="space-y-0.5 text-xs">
                  <p className="font-bold text-slate-900">
                    {addr.recipientName}{" "}
                    <span className="font-medium text-slate-500 tabular-nums">
                      · {addr.recipientPhone || addr.phone}
                    </span>
                  </p>
                  <p className="leading-relaxed text-slate-600 break-words">
                    {addr.address}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Address Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Customer Address" : "Add Customer Address"}
            </DialogTitle>
            <DialogDescription>
              Saved addresses apply to {customerName}&apos;s profile for faster
              manual orders.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={form.handleSubmit(handleSave)}
            className="space-y-3.5 pt-1"
          >
            <div>
              <Label htmlFor="addr-label">Label</Label>
              <div className="mt-1.5 flex flex-wrap gap-1.5 mb-2">
                {PRESET_LABELS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() =>
                      form.setValue("label", preset, { shouldValidate: true })
                    }
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                      watchedLabel === preset
                        ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                    )}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <Input
                id="addr-label"
                placeholder="Home / Office / Other"
                {...form.register("label")}
              />
              {form.formState.errors.label && (
                <p className="mt-1 text-xs text-destructive">
                  {form.formState.errors.label.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="addr-name">Recipient Name</Label>
                <Input
                  id="addr-name"
                  className="mt-1.5"
                  placeholder="Full name"
                  {...form.register("recipientName")}
                />
                {form.formState.errors.recipientName && (
                  <p className="mt-1 text-xs text-destructive">
                    {form.formState.errors.recipientName.message}
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="addr-phone">Mobile Number</Label>
                <Input
                  id="addr-phone"
                  className="mt-1.5 tabular-nums"
                  placeholder="01712345678"
                  {...form.register("recipientPhone")}
                />
                {form.formState.errors.recipientPhone && (
                  <p className="mt-1 text-xs text-destructive">
                    {form.formState.errors.recipientPhone.message}
                  </p>
                )}
              </div>
            </div>

            <div>
              <Label>Delivery Zone</Label>
              <div className="mt-1.5 grid grid-cols-2 gap-2.5">
                {(
                  [
                    ["inside_dhaka", "Inside Dhaka"],
                    ["outside_dhaka", "Outside Dhaka"],
                  ] as Array<[DeliveryZone, string]>
                ).map(([zoneValue, zoneTitle]) => (
                  <button
                    key={zoneValue}
                    type="button"
                    onClick={() =>
                      form.setValue("zone", zoneValue, { shouldValidate: true })
                    }
                    className={cn(
                      "min-h-10 rounded-xl border px-3 text-xs font-bold transition-all",
                      watchedZone === zoneValue
                        ? "border-indigo-600 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                    )}
                  >
                    {zoneTitle}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label htmlFor="addr-full">Full Address</Label>
              <Textarea
                id="addr-full"
                rows={3}
                className="mt-1.5"
                placeholder="House, Road, Area, Thana, District..."
                {...form.register("address")}
              />
              {form.formState.errors.address && (
                <p className="mt-1 text-xs text-destructive">
                  {form.formState.errors.address.message}
                </p>
              )}
            </div>

            <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
              <Checkbox
                checked={watchedDefault}
                onCheckedChange={(checked) =>
                  form.setValue("isDefault", Boolean(checked))
                }
              />
              <span>Set as default address</span>
            </label>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting && (
                  <Loader2 className="size-4 animate-spin" strokeWidth={2} />
                )}
                <span>{editing ? "Save Changes" : "Add Address"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Delete Customer Address</DialogTitle>
            <DialogDescription>
              Delete this address from the customer profile? Past order invoices
              will not be affected.
            </DialogDescription>
          </DialogHeader>
          {deleteTarget && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-0.5">
              <p className="font-bold text-slate-900">
                {deleteTarget.label} · {deleteTarget.recipientName}
              </p>
              <p className="text-slate-600">{deleteTarget.address}</p>
            </div>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={deleting}
              onClick={() => void confirmDelete()}
              className="bg-rose-600 text-white hover:bg-rose-700"
            >
              {deleting && (
                <Loader2 className="size-4 animate-spin" strokeWidth={2} />
              )}
              <span>Delete Address</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
