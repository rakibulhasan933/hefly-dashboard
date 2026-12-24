"use client";

import * as React from "react";
import type { AnalyticsRange } from "@/lib/contracts";

function defaultDhakaToday(): string {
  const d = new Date(Date.now() + 6 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

function defaultDhakaMonth(): string {
  return defaultDhakaToday().slice(0, 7);
}

function defaultDhakaYear(): number {
  const d = new Date(Date.now() + 6 * 60 * 60 * 1000);
  return d.getUTCFullYear();
}

function shiftDays(ymd: string, delta: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}

interface AdminCommandContextValue {
  range: AnalyticsRange;
  setRange: (range: AnalyticsRange) => void;
  month: string;
  setMonth: (month: string) => void;
  year: number;
  setYear: (year: number) => void;
  customFrom: string;
  customTo: string;
  selectMonth: (ym: string) => void;
  selectYear: (year: number) => void;
  selectCustomRange: (from: string, to: string) => void;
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
  const [month, setMonth] = React.useState<string>(defaultDhakaMonth);
  const [year, setYear] = React.useState<number>(defaultDhakaYear);
  const [customFrom, setCustomFrom] = React.useState<string>(() =>
    shiftDays(defaultDhakaToday(), -29),
  );
  const [customTo, setCustomTo] = React.useState<string>(defaultDhakaToday);
  const [copilotOpen, setCopilotOpen] = React.useState(false);
  const [pendingPrompt, setPendingPrompt] = React.useState<string | null>(null);

  const selectMonth = React.useCallback((ym: string) => {
    setMonth(ym);
    const parsedYear = Number.parseInt(ym.slice(0, 4), 10);
    if (!Number.isNaN(parsedYear)) setYear(parsedYear);
    setRange("month");
  }, []);

  const selectYear = React.useCallback((yr: number) => {
    setYear(yr);
    setRange("year");
  }, []);

  const selectCustomRange = React.useCallback((from: string, to: string) => {
    setCustomFrom(from);
    setCustomTo(to);
    if (/^\d{4}-\d{2}/.test(from)) {
      setMonth(from.slice(0, 7));
      const parsedYear = Number.parseInt(from.slice(0, 4), 10);
      if (!Number.isNaN(parsedYear)) setYear(parsedYear);
    }
    setRange("custom");
  }, []);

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
      month,
      setMonth,
      year,
      setYear,
      customFrom,
      customTo,
      selectMonth,
      selectYear,
      selectCustomRange,
      copilotOpen,
      setCopilotOpen,
      openCopilot,
      pendingPrompt,
      clearPendingPrompt,
    }),
    [
      range,
      month,
      year,
      customFrom,
      customTo,
      selectMonth,
      selectYear,
      selectCustomRange,
      copilotOpen,
      openCopilot,
      pendingPrompt,
      clearPendingPrompt,
    ],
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
