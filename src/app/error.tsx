"use client";

import { AdminRouteErrorCard } from "@/components/ui/route-error";

export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <AdminRouteErrorCard reset={reset} />;
}
