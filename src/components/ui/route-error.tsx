"use client";

import Link from "next/link";
import { AlertTriangle, Home, RefreshCw } from "lucide-react";

export function AdminRouteErrorCard({
  title = "Something went wrong",
  message = "Could not load this admin view right now. Please try again.",
  reset,
}: {
  title?: string;
  message?: string;
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-lg py-16 px-4">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 text-center shadow-sm space-y-4">
        <div className="mx-auto inline-flex size-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
          <AlertTriangle className="size-6" strokeWidth={1.8} />
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-wider text-rose-600">
            Admin Error
          </p>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{title}</h1>
          <p className="text-sm text-slate-500">{message}</p>
        </div>
        <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
          >
            <RefreshCw className="size-4" strokeWidth={1.9} />
            <span>Try Again</span>
          </button>
          <Link
            href="/"
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Home className="size-4" strokeWidth={1.9} />
            <span>Back to Home</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
