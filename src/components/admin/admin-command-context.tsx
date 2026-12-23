"use client";

import * as React from "react";
import type { AnalyticsRange } from "@/lib/contracts";

interface AdminCommandContextValue {
  range: AnalyticsRange;
  setRange: (range: AnalyticsRange) => void;
  copilotOpen: boolean;
  setCopilotOpen: (open: boolean) => void;
  openCopilot: (prompt?: string) => void;
  pendingPrompt: string | null;
  clearPendingPrompt: () => void;
}

const AdminCommandContext = React.createContext<AdminCommandContextValue | null>(
  null,
);

export function AdminCommandProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [range, setRange] = React.useState<AnalyticsRange>("30d");
  const [copilotOpen, setCopilotOpen] = React.useState(false);
  const [pendingPrompt, setPendingPrompt] = React.useState<string | null>(null);

  const openCopilot = React.useCallback((prompt?: string) => {
    if (prompt) setPendingPrompt(prompt);
    setCopilotOpen(true);
  }, []);

  const clearPendingPrompt = React.useCallback(() => {
    setPendingPrompt(null);
  }, []);

  const value = React.useMemo(
    () => ({
      range,
      setRange,
      copilotOpen,
      setCopilotOpen,
      openCopilot,
      pendingPrompt,
      clearPendingPrompt,
    }),
    [range, copilotOpen, openCopilot, pendingPrompt, clearPendingPrompt],
  );

  return (
    <AdminCommandContext.Provider value={value}>
      {children}
    </AdminCommandContext.Provider>
  );
}

export function useAdminCommand() {
  const ctx = React.useContext(AdminCommandContext);
  if (!ctx) {
    throw new Error("useAdminCommand must be used inside AdminCommandProvider");
  }
  return ctx;
}
