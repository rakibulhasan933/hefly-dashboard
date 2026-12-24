"use client";

import * as React from "react";
import {
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AnalyticsRange } from "@/lib/contracts";
import { cn } from "@/lib/utils";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function dhakaTodayYmd(): string {
  return new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function addMonthsYm(ym: string, delta: number): string {
  const [yStr, mStr] = ym.split("-");
  const y = Number.parseInt(yStr || "2026", 10);
  const m = Number.parseInt(mStr || "1", 10);
  const idx = y * 12 + (m - 1) + delta;
  const ny = Math.floor(idx / 12);
  const nm = (idx % 12) + 1;
  return `${ny}-${String(nm).padStart(2, "0")}`;
}

function formatShortYmd(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return ymd;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function shiftYmd(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function rangeToDates(
  range: AnalyticsRange,
  month: string,
  year: number,
  customFrom: string,
  customTo: string,
): { from: string; to: string } {
  const today = dhakaTodayYmd();
  if (range === "custom" && customFrom && customTo) {
    return { from: customFrom, to: customTo };
  }
  if (range === "7d") {
    return { from: shiftYmd(today, -6), to: today };
  }
  if (range === "30d") {
    return { from: shiftYmd(today, -29), to: today };
  }
  if (range === "90d") {
    return { from: shiftYmd(today, -89), to: today };
  }
  if (range === "this_month") {
    return { from: `${today.slice(0, 7)}-01`, to: today };
  }
  if (range === "last_month") {
    const prevYm = addMonthsYm(today.slice(0, 7), -1);
    const [py, pm] = prevYm.split("-").map(Number);
    const lastDay = new Date(Date.UTC(py, pm, 0)).getUTCDate();
    return {
      from: `${prevYm}-01`,
      to: `${prevYm}-${String(lastDay).padStart(2, "0")}`,
    };
  }
  if (range === "year") {
    return { from: `${year}-01-01`, to: `${year}-12-31` };
  }
  const [my, mm] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(my || 2026, mm || 1, 0)).getUTCDate();
  return {
    from: `${month}-01`,
    to: `${month}-${String(lastDay).padStart(2, "0")}`,
  };
}

export interface DateMonthPickerProps {
  range: AnalyticsRange;
  month: string;
  year: number;
  customFrom: string;
  customTo: string;
  onSelectPreset: (range: AnalyticsRange) => void;
  onSelectMonth: (ym: string) => void;
  onSelectYear: (year: number) => void;
  onSelectCustomRange: (from: string, to: string) => void;
  className?: string;
}

export function DateMonthPicker({
  range,
  month,
  year,
  customFrom,
  customTo,
  onSelectPreset,
  onSelectMonth,
  onSelectYear,
  onSelectCustomRange,
  className,
}: DateMonthPickerProps) {
  const [open, setOpen] = React.useState(false);
  const [tab, setTab] = React.useState<"month" | "calendar">(
    range === "custom" ? "calendar" : "month",
  );
  const [pickerYear, setPickerYear] = React.useState<number>(year);
  const [calMonth, setCalMonth] = React.useState<string>(month);
  const [draftStart, setDraftStart] = React.useState<string>(customFrom);
  const [draftEnd, setDraftEnd] = React.useState<string>(customTo);
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  const togglePopover = () => {
    setOpen((wasOpen) => {
      if (!wasOpen) {
        setPickerYear(year);
        setCalMonth(month);
        setDraftStart(customFrom);
        setDraftEnd(customTo);
      }
      return !wasOpen;
    });
  };

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const activeLabel = React.useMemo(() => {
    if (range === "7d") return "Last 7 Days";
    if (range === "30d") return "Last 30 Days";
    if (range === "90d") return "Last 90 Days";
    if (range === "this_month") return "This Month";
    if (range === "last_month") return "Last Month";
    if (range === "year") return `Year ${year}`;
    if (range === "custom" && customFrom && customTo) {
      return `${formatShortYmd(customFrom)} – ${formatShortYmd(customTo)}`;
    }
    const [y, m] = month.split("-").map(Number);
    return `${MONTHS[(m || 1) - 1] ?? m} ${y || year}`;
  }, [range, month, year, customFrom, customTo]);

  const stepPeriod = (delta: -1 | 1) => {
    if (range === "year") {
      onSelectYear(year + delta);
      return;
    }
    if (range === "custom" && customFrom && customTo) {
      const start = new Date(`${customFrom}T00:00:00Z`).getTime();
      const end = new Date(`${customTo}T00:00:00Z`).getTime();
      const span = Math.max(1, Math.round((end - start) / 86_400_000) + 1);
      onSelectCustomRange(
        shiftYmd(customFrom, delta * span),
        shiftYmd(customTo, delta * span),
      );
      return;
    }
    const baseYm =
      range === "this_month"
        ? dhakaTodayYmd().slice(0, 7)
        : range === "last_month"
          ? addMonthsYm(dhakaTodayYmd().slice(0, 7), -1)
          : month;
    onSelectMonth(addMonthsYm(baseYm, delta));
  };

  // Build Sun–Sat calendar cells for calMonth
  const calendarDays = React.useMemo(() => {
    const [yStr, mStr] = calMonth.split("-");
    const cy = Number.parseInt(yStr || "2026", 10);
    const cm = Number.parseInt(mStr || "1", 10);
    const firstDow = new Date(Date.UTC(cy, cm - 1, 1)).getUTCDay();
    const totalDays = new Date(Date.UTC(cy, cm, 0)).getUTCDate();
    const cells: Array<{ ymd: string; day: number } | null> = [];
    for (let i = 0; i < firstDow; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) {
      cells.push({
        ymd: `${cy}-${String(cm).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
        day: d,
      });
    }
    return {
      cy,
      cm,
      label: `${MONTHS[cm - 1] ?? cm} ${cy}`,
      cells,
    };
  }, [calMonth]);

  const handleDayClick = (ymd: string) => {
    if (!draftStart || (draftStart && draftEnd)) {
      setDraftStart(ymd);
      setDraftEnd("");
      return;
    }
    if (ymd < draftStart) {
      setDraftStart(ymd);
      setDraftEnd(draftStart);
      onSelectCustomRange(ymd, draftStart);
      setOpen(false);
    } else {
      setDraftEnd(ymd);
      onSelectCustomRange(draftStart, ymd);
      setOpen(false);
    }
  };

  return (
    <div
      ref={containerRef}
      className={cn("relative inline-flex items-center", className)}
    >
      <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-0.5 shadow-xs">
        <button
          type="button"
          onClick={() => stepPeriod(-1)}
          aria-label="Previous period"
          className="inline-flex size-8 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
        >
          <ChevronLeft className="size-4" strokeWidth={2} />
        </button>

        <button
          type="button"
          onClick={togglePopover}
          aria-expanded={open}
          aria-label="Open calendar date and month picker"
          className="inline-flex h-8 items-center gap-2 rounded-lg px-3 text-xs font-bold text-slate-800 transition-colors hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
        >
          <CalendarIcon className="size-3.5 text-indigo-600" strokeWidth={2} />
          <span className="whitespace-nowrap">{activeLabel}</span>
          <ChevronDown className="size-3.5 text-slate-400" strokeWidth={2} />
        </button>

        <button
          type="button"
          onClick={() => stepPeriod(1)}
          aria-label="Next period"
          className="inline-flex size-8 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
        >
          <ChevronRight className="size-4" strokeWidth={2} />
        </button>
      </div>

      {open && (
        <div
          role="dialog"
          aria-label="Calendar date and month picker"
          className="absolute right-0 top-full z-50 mt-2 w-[310px] sm:w-[340px] rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xl space-y-3"
        >
          {/* Quick Presets */}
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "7d", label: "7D" },
                { id: "30d", label: "30D" },
                { id: "90d", label: "90D" },
                { id: "this_month", label: "This Month" },
                { id: "last_month", label: "Last Month" },
                { id: "year", label: `Year ${pickerYear}` },
              ] as Array<{ id: AnalyticsRange; label: string }>
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  if (preset.id === "year") {
                    onSelectYear(pickerYear);
                  } else {
                    onSelectPreset(preset.id);
                  }
                  setOpen(false);
                }}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer",
                  range === preset.id
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700",
                )}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Tabs: Month (3x4 grid) | Calendar (Sun-Sat range) */}
          <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-0.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setTab("month")}
              className={cn(
                "rounded-lg py-1.5 transition-colors cursor-pointer",
                tab === "month"
                  ? "bg-white text-indigo-700 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900",
              )}
            >
              Month
            </button>
            <button
              type="button"
              onClick={() => setTab("calendar")}
              className={cn(
                "rounded-lg py-1.5 transition-colors cursor-pointer",
                tab === "calendar"
                  ? "bg-white text-indigo-700 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900",
              )}
            >
              Calendar
            </button>
          </div>

          {tab === "month" ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <button
                  type="button"
                  onClick={() => setPickerYear((y) => y - 1)}
                  aria-label="Previous year"
                  className="inline-flex size-7 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  <ChevronLeft className="size-3.5" />
                </button>
                <span className="text-xs font-extrabold text-slate-900 tabular-nums">
                  {pickerYear}
                </span>
                <button
                  type="button"
                  onClick={() => setPickerYear((y) => y + 1)}
                  aria-label="Next year"
                  className="inline-flex size-7 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  <ChevronRight className="size-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {MONTHS.map((label, idx) => {
                  const ym = `${pickerYear}-${String(idx + 1).padStart(2, "0")}`;
                  const active = range === "month" && month === ym;
                  return (
                    <button
                      key={ym}
                      type="button"
                      onClick={() => {
                        onSelectMonth(ym);
                        setOpen(false);
                      }}
                      className={cn(
                        "rounded-xl py-2 text-xs font-bold transition-colors cursor-pointer",
                        active
                          ? "bg-indigo-600 text-white shadow-xs"
                          : "border border-slate-200/80 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/70 hover:text-indigo-700",
                      )}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <button
                  type="button"
                  onClick={() => setCalMonth((m) => addMonthsYm(m, -1))}
                  aria-label="Previous calendar month"
                  className="inline-flex size-7 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  <ChevronLeft className="size-3.5" />
                </button>
                <span className="text-xs font-extrabold text-slate-900">
                  {calendarDays.label}
                </span>
                <button
                  type="button"
                  onClick={() => setCalMonth((m) => addMonthsYm(m, 1))}
                  aria-label="Next calendar month"
                  className="inline-flex size-7 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  <ChevronRight className="size-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase text-slate-400">
                {WEEKDAYS.map((w) => (
                  <span key={w}>{w}</span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-xs tabular-nums">
                {calendarDays.cells.map((cell, idx) => {
                  if (!cell) {
                    return <span key={`empty-${idx}`} />;
                  }
                  const isStart = draftStart === cell.ymd;
                  const isEnd = draftEnd === cell.ymd;
                  const inRange =
                    Boolean(draftStart && draftEnd) &&
                    cell.ymd > draftStart &&
                    cell.ymd < draftEnd;
                  return (
                    <button
                      key={cell.ymd}
                      type="button"
                      onClick={() => handleDayClick(cell.ymd)}
                      className={cn(
                        "h-8 rounded-lg font-semibold transition-colors cursor-pointer",
                        isStart || isEnd
                          ? "bg-indigo-600 font-bold text-white"
                          : inRange
                            ? "bg-indigo-100 text-indigo-800"
                            : "text-slate-700 hover:bg-slate-100",
                      )}
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                <span>
                  {draftStart && !draftEnd
                    ? `Start: ${formatShortYmd(draftStart)} (pick end)`
                    : draftStart && draftEnd
                      ? `${formatShortYmd(draftStart)} → ${formatShortYmd(draftEnd)}`
                      : "Click start & end dates"}
                </span>
                {draftStart && (
                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    onClick={() => {
                      setDraftStart("");
                      setDraftEnd("");
                    }}
                  >
                    Clear
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
