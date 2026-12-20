import { LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AdminHomePage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-background px-4 py-12 text-foreground">
      <section className="w-full max-w-xl border border-border bg-card p-6 sm:p-8">
        <div className="flex items-center gap-2 text-xs font-bold tracking-widest text-muted-foreground uppercase">
          <LayoutDashboard className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Hefly Admin</span>
        </div>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight uppercase">
          Operations Console
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Admin foundation ready. Sign in to manage orders, catalog, inventory, and settings.
        </p>
        <div className="mt-6">
          <Button type="button" className="rounded-none uppercase tracking-wider">
            Admin Sign In
          </Button>
        </div>
      </section>
    </main>
  );
}
