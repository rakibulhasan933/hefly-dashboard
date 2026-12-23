"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { AdminApiError, adminApiFetch } from "@/lib/api";
import {
  RETURN_STATUSES,
  type AdminReturnDto,
  type PaginationMeta,
  type ReturnStatus,
} from "@/lib/contracts";
import { EntityStatusPill } from "@/components/admin/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const NEXT_RETURN_STATUSES: ReturnStatus[] = [
  "approved",
  "rejected",
  "received",
  "refunded",
  "exchanged",
];

export default function ReturnsPage() {
  const [items, setItems] = useState<AdminReturnDto[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [editing, setEditing] = useState<AdminReturnDto | null>(null);
  const [nextStatus, setNextStatus] = useState<ReturnStatus>("approved");
  const [adminNote, setAdminNote] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchReturns = useCallback(async () => {
    const sp = new URLSearchParams();
    sp.set("page", String(page));
    sp.set("limit", "20");
    if (statusFilter !== "all") sp.set("status", statusFilter);
    return adminApiFetch<{
      items: AdminReturnDto[];
      meta: PaginationMeta;
    }>(`/returns?${sp.toString()}`);
  }, [page, statusFilter]);

  const loadReturns = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchReturns();
      setItems(res.items);
      setMeta(res.meta);
    } catch (err) {
      toast.error(
        err instanceof AdminApiError ? err.message : "Failed to load returns.",
      );
    } finally {
      setLoading(false);
    }
  }, [fetchReturns]);

  useEffect(() => {
    let active = true;
    fetchReturns()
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
              : "Failed to load returns.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchReturns]);

  function openUpdateModal(ret: AdminReturnDto) {
    setEditing(ret);
    setNextStatus(
      ret.status === "requested"
        ? "approved"
        : (ret.status as ReturnStatus),
    );
    setAdminNote(ret.adminNote || "");
  }

  async function submitUpdate() {
    if (!editing) return;
    setSaving(true);
    try {
      await adminApiFetch(`/returns/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: nextStatus,
          adminNote: adminNote.trim() || undefined,
        }),
      });
      toast.success(
        nextStatus === "received"
          ? "Return marked received and stock restored."
          : "Return request updated.",
      );
      setEditing(null);
      await loadReturns();
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Failed to update return request.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            After-Sales
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Returns &amp; Exchanges
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {meta.total} requests · Marking Received restocks items automatically
          </p>
        </div>

        <div className="w-full sm:w-52">
          <Select
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v || "all");
              setPage(1);
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {RETURN_STATUSES.map((st) => (
                <SelectItem key={st} value={st}>
                  {st.toUpperCase()}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm divide-y divide-slate-100 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12 text-xs text-slate-500 gap-2">
            <Loader2 className="size-4 animate-spin text-indigo-600" strokeWidth={2} />
            <span>Loading return requests...</span>
          </div>
        ) : items.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No return or exchange requests found.
          </div>
        ) : (
          items.map((ret) => (
            <div
              key={ret.id}
              className="p-4 sm:p-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="space-y-1.5 text-xs flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/orders/${ret.orderId}`}
                    className="font-bold text-sm text-slate-900 hover:text-indigo-600 hover:underline"
                  >
                    {ret.orderNumber}
                  </Link>
                  <Badge variant="violet" className="uppercase">
                    {ret.type}
                  </Badge>
                  <EntityStatusPill status={ret.status} />
                  <span className="text-slate-400">
                    {new Date(ret.createdAt).toLocaleString()}
                  </span>
                </div>

                <p className="text-slate-700">
                  <strong className="uppercase">Reason:</strong> {ret.reason}
                </p>

                <div className="flex flex-wrap gap-2 pt-0.5">
                  {ret.items.map((it, idx) => (
                    <span
                      key={`${it.orderItemId}-${idx}`}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px]"
                    >
                      Qty {it.qty}
                      {it.desiredSize
                        ? ` · Exchange size: ${it.desiredSize}`
                        : ""}
                      {it.desiredColour ? ` · ${it.desiredColour}` : ""}
                    </span>
                  ))}
                </div>

                {ret.adminNote && (
                  <p className="text-[11px] text-muted-foreground">
                    Admin note: {ret.adminNote}
                  </p>
                )}
              </div>

              <div className="shrink-0">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={ret.status === "rejected"}
                  onClick={() => openUpdateModal(ret)}
                >
                  <RotateCcw className="size-3.5" strokeWidth={1.9} />
                  <span>
                    {ret.status === "rejected" ? "Closed" : "Update Status"}
                  </span>
                </Button>
              </div>
            </div>
          ))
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

      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => !open && setEditing(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Update Return {editing?.orderNumber ?? ""}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Next Status</Label>
              <Select
                value={nextStatus}
                onValueChange={(v) =>
                  setNextStatus((v as ReturnStatus) || "approved")
                }
              >
                <SelectTrigger className="mt-1.5 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {NEXT_RETURN_STATUSES.map((st) => (
                    <SelectItem key={st} value={st}>
                      {st.toUpperCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {nextStatus === "received" && (
                <p className="text-[11px] text-muted-foreground mt-1">
                  Moving to Received will restock returned variant quantities in
                  inventory.
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="ret-note">Admin Note</Label>
              <Textarea
                id="ret-note"
                rows={3}
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder="Inspection note, courier tracking, or resolution details..."
                className="mt-1.5"
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditing(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={saving}
                onClick={() => void submitUpdate()}
              >
                {saving && (
                  <Loader2 className="size-4 animate-spin" strokeWidth={2} />
                )}
                <span>Save Status</span>
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
