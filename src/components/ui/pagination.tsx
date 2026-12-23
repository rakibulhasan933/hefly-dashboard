"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

function buildPageRange(current: number, totalPages: number): Array<number | "ellipsis"> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = new Set<number>([1, totalPages, current - 1, current, current + 1]);
  const sorted = Array.from(pages)
    .filter((p) => p >= 1 && p <= totalPages)
    .sort((a, b) => a - b);

  const out: Array<number | "ellipsis"> = [];
  for (let i = 0; i < sorted.length; i++) {
    const p = sorted[i]!;
    if (i > 0 && p - sorted[i - 1]! > 1) {
      out.push("ellipsis");
    }
    out.push(p);
  }
  return out;
}

export function Pagination({
  page,
  limit,
  total,
  totalPages,
  hrefBuilder,
  onPageChange,
  className,
}: {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hrefBuilder?: (targetPage: number) => string;
  onPageChange?: (targetPage: number) => void;
  className?: string;
}) {
  if (total <= 0) return null;

  const start = (page - 1) * limit + 1;
  const end = Math.min(total, page * limit);
  const items = buildPageRange(page, Math.max(1, totalPages));

  const renderControl = (
    target: number,
    label: React.ReactNode,
    disabled: boolean,
    isActive: boolean,
    ariaLabel: string,
  ) => {
    const baseClass = cn(
      "inline-flex min-h-9 min-w-9 items-center justify-center rounded-xl border px-3 text-xs font-semibold transition-colors tabular-nums cursor-pointer",
      isActive
        ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
      disabled && "pointer-events-none opacity-40",
    );

    if (hrefBuilder && !disabled && !isActive) {
      return (
        <Link
          key={ariaLabel}
          href={hrefBuilder(target)}
          aria-label={ariaLabel}
          className={baseClass}
        >
          {label}
        </Link>
      );
    }

    return (
      <button
        key={ariaLabel}
        type="button"
        disabled={disabled || isActive}
        aria-current={isActive ? "page" : undefined}
        aria-label={ariaLabel}
        onClick={() => onPageChange?.(target)}
        className={baseClass}
      >
        {label}
      </button>
    );
  };

  return (
    <nav
      aria-label="Pagination"
      className={cn(
        "flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <p className="text-xs font-medium text-slate-500 tabular-nums">
        Showing <span className="font-bold text-slate-900">{start}</span>–
        <span className="font-bold text-slate-900">{end}</span> of{" "}
        <span className="font-bold text-slate-900">{total}</span>
      </p>

      {totalPages > 1 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {renderControl(
            Math.max(1, page - 1),
            <>
              <ChevronLeft className="size-4" strokeWidth={1.9} />
              <span className="hidden sm:inline ml-1">Previous</span>
            </>,
            page <= 1,
            false,
            "Previous page",
          )}

          {items.map((entry, idx) =>
            entry === "ellipsis" ? (
              <span
                key={`ellipsis-${idx}`}
                className="inline-flex min-h-9 min-w-7 items-center justify-center text-xs font-bold text-slate-400"
                aria-hidden="true"
              >
                ...
              </span>
            ) : (
              renderControl(
                entry,
                entry,
                false,
                entry === page,
                `Page ${entry}`,
              )
            ),
          )}

          {renderControl(
            Math.min(totalPages, page + 1),
            <>
              <span className="hidden sm:inline mr-1">Next</span>
              <ChevronRight className="size-4" strokeWidth={1.9} />
            </>,
            page >= totalPages,
            false,
            "Next page",
          )}
        </div>
      )}
    </nav>
  );
}
