"use client";

import Link from "next/link";
import { Archivo } from "next/font/google";
import { AlertTriangle, Home, RefreshCw } from "lucide-react";
import "./globals.css";

const archivo = Archivo({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-archivo",
});

export default function AdminGlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en" className={archivo.variable}>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <main className="mx-auto flex min-h-screen max-w-lg items-center px-4 py-12">
          <div className="w-full border border-border bg-white p-6 sm:p-8 text-center space-y-4">
            <div className="mx-auto inline-flex size-11 items-center justify-center border border-border bg-background">
              <AlertTriangle className="size-5" strokeWidth={1.8} />
            </div>
            <h1 className="text-xl font-black uppercase tracking-tight">
              Admin Error
            </h1>
            <p className="text-sm text-muted-foreground">
              Something went wrong while rendering the admin dashboard.
            </p>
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
        </main>
      </body>
    </html>
  );
}
