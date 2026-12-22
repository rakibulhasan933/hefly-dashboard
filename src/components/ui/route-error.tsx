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
      <div className="border border-border bg-white p-6 sm:p-8 text-center space-y-4">
        <div className="mx-auto inline-flex size-11 items-center justify-center border border-border bg-background">
          <AlertTriangle className="size-5 text-foreground" strokeWidth={1.8} />
        </div>
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Admin Error
          </p>
          <h1 className="text-xl font-black uppercase tracking-tight">{title}</h1>
          <p className="text-sm text-muted-foreground">{message}</p>
        </div>
        <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-10 items-center justify-center gap-2 bg-primary px-5 text-xs font-bold uppercase tracking-wider text-primary-foreground hover:bg-primary/90"
          >
            <RefreshCw className="size-4" strokeWidth={1.9} />
            <span>Try Again</span>
          </button>
          <Link
            href="/"
            className="inline-flex min-h-10 items-center justify-center gap-2 border border-border bg-white px-5 text-xs font-bold uppercase tracking-wider text-foreground hover:bg-muted"
          >
            <Home className="size-4" strokeWidth={1.9} />
            <span>Back to Home</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
