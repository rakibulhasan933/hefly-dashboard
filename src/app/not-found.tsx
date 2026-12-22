import Link from "next/link";
import { Home } from "lucide-react";

export default function AdminNotFound() {
  return (
    <div className="mx-auto max-w-lg py-16 px-4">
      <div className="border border-border bg-white p-6 sm:p-8 text-center space-y-4">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
          404 · Not Found
        </p>
        <h1 className="text-2xl font-black uppercase tracking-tight">
          Admin Page Not Found
        </h1>
        <p className="text-sm text-muted-foreground">
          The requested admin page or resource does not exist.
        </p>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex min-h-10 items-center justify-center gap-2 bg-primary px-5 text-xs font-bold uppercase tracking-wider text-primary-foreground hover:bg-primary/90"
          >
            <Home className="size-4" strokeWidth={1.9} />
            <span>Back to Home</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
