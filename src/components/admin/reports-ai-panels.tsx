"use client";

import * as React from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Loader2,
  Megaphone,
  RefreshCw,
  Send,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AdminApiError, adminApiFetch } from "@/lib/api";
import {
  formatBdtPaisa,
  type AdminAiClearanceCopyDto,
  type AdminAiInventoryBriefDto,
  type AdminAiMonthlyAnalysisDto,
  type AdminAiPoGuardDto,
  type AdminAiReportAskDto,
  type AdminInventoryValuationItemDto,
} from "@/lib/contracts";
import { formatVariantSizeColour } from "@/lib/pdf-fulfillment";
import { cn } from "@/lib/utils";

export function InventoryAiStrategyPanel({
  brief,
  loading,
  language,
  includeInPrint,
  onToggleIncludeInPrint,
  onChangeLanguage,
  onRegenerate,
  onOpenClearanceModal,
}: {
  brief: AdminAiInventoryBriefDto | null;
  loading: boolean;
  language: "en" | "bn";
  includeInPrint: boolean;
  onToggleIncludeInPrint: (val: boolean) => void;
  onChangeLanguage: (lang: "en" | "bn") => void;
  onRegenerate: () => void;
  onOpenClearanceModal: () => void;
}) {
  return (
    <section className="rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/70 via-white to-sky-50/50 p-4 shadow-xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white">
            <Sparkles className="size-3" />
            <span>AI Strategy Brief</span>
          </span>
          {brief && (
            <Badge variant={brief.aiPowered ? "default" : "secondary"}>
              {brief.aiPowered
                ? "AI Insight · Review before acting"
                : "Rule-Based Fallback"}
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-bold">
            {(["en", "bn"] as const).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => onChangeLanguage(lang)}
                className={cn(
                  "rounded-md px-2 py-0.5 uppercase cursor-pointer",
                  language === lang
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:text-slate-900",
                )}
              >
                {lang}
              </button>
            ))}
          </div>

          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={loading}
            onClick={onRegenerate}
          >
            <RefreshCw
              className={cn("size-3", loading && "animate-spin")}
            />
            <span>Regenerate</span>
          </Button>

          <Button
            type="button"
            size="xs"
            onClick={onOpenClearanceModal}
          >
            <Megaphone className="size-3" />
            <span>Generate Clearance Copy</span>
          </Button>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700">
            <Checkbox
              checked={includeInPrint}
              onCheckedChange={(c) => onToggleIncludeInPrint(Boolean(c))}
            />
            <span>Include AI Brief in Print</span>
          </label>
        </div>
      </div>

      {loading && !brief ? (
        <div className="flex items-center gap-2 py-4 text-xs text-slate-500">
          <Loader2 className="size-4 animate-spin text-indigo-600" />
          <span>Analyzing dead stock concentration &amp; fast-mover runway...</span>
        </div>
      ) : brief ? (
        <div className="space-y-3 text-xs">
          <p className="font-medium leading-relaxed text-slate-800">
            {brief.executiveSummary}
          </p>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-rose-200/80 bg-white p-3 space-y-1.5">
              <p className="text-[11px] font-extrabold uppercase text-rose-700">
                Clearance Playbook
              </p>
              {brief.clearancePlaybook.length === 0 ? (
                <p className="text-slate-500">No dead-stock families flagged.</p>
              ) : (
                brief.clearancePlaybook.slice(0, 3).map((c, idx) => (
                  <div
                    key={idx}
                    className="border-b border-slate-100 pb-1.5 last:border-b-0 last:pb-0"
                  >
                    <p className="font-bold text-slate-900">
                      {c.productName}{" "}
                      <span className="text-rose-700">
                        ({c.suggestedDiscountBand})
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-600">{c.rationale}</p>
                  </div>
                ))
              )}
            </div>

            <div className="rounded-xl border border-emerald-200/80 bg-white p-3 space-y-1.5">
              <p className="text-[11px] font-extrabold uppercase text-emerald-700">
                Fast-Mover Restock Alerts
              </p>
              {brief.restockAlerts.length === 0 ? (
                <p className="text-slate-500">
                  No urgent restock shortages detected.
                </p>
              ) : (
                brief.restockAlerts.slice(0, 3).map((r, idx) => (
                  <div
                    key={idx}
                    className="border-b border-slate-100 pb-1.5 last:border-b-0 last:pb-0"
                  >
                    <p className="font-bold text-slate-900">
                      {r.sku} · {r.currentStock} left
                    </p>
                    <p className="text-[11px] text-slate-600">
                      {r.rationale} · Suggest +{r.suggestedReorderQty} pcs
                    </p>
                  </div>
                ))
              )}
            </div>

            <div className="rounded-xl border border-indigo-200/80 bg-white p-3 space-y-1.5">
              <p className="text-[11px] font-extrabold uppercase text-indigo-700">
                Top 3 Actions
              </p>
              <ul className="list-disc space-y-1 pl-4 text-[11px] text-slate-700">
                {brief.topThreeActions.map((act, idx) => (
                  <li key={idx}>{act}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

export function MonthlyAiTakeawaysPanel({
  analysis,
  loading,
  language,
  includeInPrint,
  onToggleIncludeInPrint,
  onChangeLanguage,
  onRegenerate,
}: {
  analysis: AdminAiMonthlyAnalysisDto | null;
  loading: boolean;
  language: "en" | "bn";
  includeInPrint: boolean;
  onToggleIncludeInPrint: (val: boolean) => void;
  onChangeLanguage: (lang: "en" | "bn") => void;
  onRegenerate: () => void;
}) {
  return (
    <section className="rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/70 via-white to-violet-50/50 p-4 shadow-xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white">
            <Sparkles className="size-3" />
            <span>AI Monthly Takeaways</span>
          </span>
          {analysis && (
            <Badge variant={analysis.aiPowered ? "default" : "secondary"}>
              {analysis.aiPowered
                ? "AI Insight · Review before acting"
                : "Rule-Based Fallback"}
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-bold">
            {(["en", "bn"] as const).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => onChangeLanguage(lang)}
                className={cn(
                  "rounded-md px-2 py-0.5 uppercase cursor-pointer",
                  language === lang
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:text-slate-900",
                )}
              >
                {lang}
              </button>
            ))}
          </div>

          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={loading}
            onClick={onRegenerate}
          >
            <RefreshCw
              className={cn("size-3", loading && "animate-spin")}
            />
            <span>Regenerate</span>
          </Button>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700">
            <Checkbox
              checked={includeInPrint}
              onCheckedChange={(c) => onToggleIncludeInPrint(Boolean(c))}
            />
            <span>Include Takeaways in Print</span>
          </label>
        </div>
      </div>

      {loading && !analysis ? (
        <div className="flex items-center gap-2 py-4 text-xs text-slate-500">
          <Loader2 className="size-4 animate-spin text-indigo-600" />
          <span>Analyzing MoM revenue, courier &amp; zone shifts...</span>
        </div>
      ) : analysis ? (
        <div className="space-y-2.5 text-xs">
          <p className="text-sm font-extrabold text-slate-900">
            {analysis.takeawayHeadline}
          </p>
          <p className="text-slate-700">{analysis.momShiftSummary}</p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-[11px] font-extrabold uppercase text-indigo-700">
                Zone Return Variance
              </p>
              <p className="mt-1 text-slate-700">{analysis.zoneVarianceNote}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-[11px] font-extrabold uppercase text-emerald-700">
                Courier Ranking
              </p>
              <p className="mt-1 text-slate-700">{analysis.courierInsight}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-[11px] font-extrabold uppercase text-amber-700">
                Next-Month Actions
              </p>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-700">
                {analysis.nextMonthActions.map((act, i) => (
                  <li key={i}>{act}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

export function ReportAskAiBar({
  reportType,
  deadDays,
  month,
  answer,
  includeInPrint,
  onToggleIncludeInPrint,
  onResult,
}: {
  reportType: "inventory_valuation" | "monthly_sales";
  deadDays?: 30 | 60 | 90;
  month?: string;
  answer: AdminAiReportAskDto | null;
  includeInPrint: boolean;
  onToggleIncludeInPrint: (val: boolean) => void;
  onResult: (res: AdminAiReportAskDto) => void;
}) {
  const [question, setQuestion] = React.useState("");
  const [asking, setAsking] = React.useState(false);

  const chips =
    reportType === "inventory_valuation"
      ? [
          "Estimated recovery at 20% off XL/XXL dead stock?",
          "Estimated recovery at 25% off dead stock?",
          "Which dead SKUs tie up the most capital?",
        ]
      : [
          "Why did delivery rate shift vs last month?",
          "Compare Inside Dhaka vs Outside Dhaka returns",
          "Which courier should get priority next month?",
        ];

  const submitQuestion = async (qText: string, refresh = false) => {
    const clean = qText.trim();
    if (clean.length < 3) return;
    setAsking(true);
    try {
      const res = await adminApiFetch<AdminAiReportAskDto>("/reports/ai-ask", {
        method: "POST",
        body: JSON.stringify({
          reportType,
          question: clean,
          deadDays,
          month,
          refresh,
        }),
      });
      onResult(res);
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Could not analyze report question.",
      );
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="no-print rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-indigo-700">
          <Sparkles className="size-3.5" />
          <span>Ask AI about this report</span>
        </span>
        {answer && (
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700">
            <Checkbox
              checked={includeInPrint}
              onCheckedChange={(c) => onToggleIncludeInPrint(Boolean(c))}
            />
            <span>Include AI Note in Print</span>
          </label>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {chips.map((chip) => (
          <button
            key={chip}
            type="button"
            disabled={asking}
            onClick={() => {
              setQuestion(chip);
              void submitQuestion(chip);
            }}
            className="rounded-full border border-indigo-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50 cursor-pointer"
          >
            {chip}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuestion(question);
        }}
        className="flex gap-2"
      >
        <Input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a scenario question (e.g. Estimated recovery at 20% off dead stock?)..."
          className="h-9 bg-white text-xs"
        />
        <Button type="submit" size="sm" disabled={asking || question.trim().length < 3}>
          {asking ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Send className="size-3.5" />
          )}
          <span>Ask</span>
        </Button>
      </form>

      {answer && (
        <div className="rounded-xl border border-indigo-200/80 bg-white p-3 text-xs space-y-1">
          <div className="flex items-center justify-between gap-2">
            <Badge variant={answer.aiPowered ? "default" : "secondary"}>
              {answer.aiPowered
                ? "AI Insight · Review before acting"
                : "Rule-Based Fallback"}
            </Badge>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              disabled={asking}
              onClick={() => void submitQuestion(answer.question, true)}
            >
              <RefreshCw className={cn("size-3", asking && "animate-spin")} />
              <span>Regenerate</span>
            </Button>
          </div>
          {answer.deterministicMathSummary && (
            <p className="font-bold text-indigo-900 tabular-nums">
              {answer.deterministicMathSummary}
            </p>
          )}
          <p className="text-slate-700 leading-relaxed">{answer.answer}</p>
        </div>
      )}
    </div>
  );
}

export function ClearanceCopyModal({
  open,
  onOpenChange,
  deadItems,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deadItems: AdminInventoryValuationItemDto[];
}) {
  const candidates = React.useMemo(() => deadItems.slice(0, 15), [deadItems]);
  const [selectedSkus, setSelectedSkus] = React.useState<Set<string> | null>(
    null,
  );
  const [discountPct, setDiscountPct] = React.useState("20");
  const [tone, setTone] = React.useState<"en" | "bn" | "banglish">("en");
  const [generating, setGenerating] = React.useState(false);
  const [result, setResult] = React.useState<AdminAiClearanceCopyDto | null>(
    null,
  );
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  const effectiveSelectedSkus = React.useMemo(
    () =>
      selectedSkus ?? new Set(candidates.slice(0, 2).map((c) => c.sku)),
    [selectedSkus, candidates],
  );

  const toggleSku = (sku: string) => {
    setSelectedSkus((prev) => {
      const base = prev ?? new Set(candidates.slice(0, 2).map((c) => c.sku));
      const next = new Set(base);
      if (next.has(sku)) {
        next.delete(sku);
      } else if (next.size < 3) {
        next.add(sku);
      } else {
        toast.error("Select up to 3 dead-stock products at a time.");
      }
      return next;
    });
  };

  const handleGenerate = async () => {
    const picked = candidates.filter((c) => effectiveSelectedSkus.has(c.sku));
    if (picked.length === 0) {
      toast.error("Select at least 1 dead-stock product.");
      return;
    }
    const pct = Math.min(80, Math.max(5, Number.parseInt(discountPct, 10) || 20));
    setGenerating(true);
    try {
      const res = await adminApiFetch<AdminAiClearanceCopyDto>(
        "/reports/ai-clearance-copy",
        {
          method: "POST",
          body: JSON.stringify({
            items: picked.map((p) => ({
              productName: p.productName,
              sku: p.sku,
              variantLabel: formatVariantSizeColour(p.size, p.colour),
              currentStock: p.currentStock,
              unitPricePaisa: p.unitSellingPricePaisa,
            })),
            discountPct: pct,
            tone,
          }),
        },
      );
      setResult(res);
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Could not generate clearance copy.",
      );
    } finally {
      setGenerating(false);
    }
  };

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success("Copied to clipboard");
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      toast.error("Could not copy text.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Generate Social Clearance Copy</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 text-xs">
          <div className="space-y-1.5">
            <Label>Pick 1–3 Dead-Stock SKUs</Label>
            <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 p-2.5">
              {candidates.length === 0 ? (
                <p className="text-slate-500">No dead-stock items available.</p>
              ) : (
                candidates.map((item) => (
                  <label
                    key={item.variantId}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1 hover:bg-slate-50"
                  >
                    <span className="flex items-center gap-2">
                      <Checkbox
                        checked={effectiveSelectedSkus.has(item.sku)}
                        onCheckedChange={() => toggleSku(item.sku)}
                      />
                      <span className="font-semibold text-slate-900">
                        {item.productName} (
                        {formatVariantSizeColour(item.size, item.colour)})
                      </span>
                    </span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {item.sku} · {formatBdtPaisa(item.unitSellingPricePaisa)}
                    </span>
                  </label>
                ))
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="cc-discount">Discount % (5–80)</Label>
              <Input
                id="cc-discount"
                type="number"
                min={5}
                max={80}
                value={discountPct}
                onChange={(e) => setDiscountPct(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label>Tone / Language</Label>
              <Select
                value={tone}
                onValueChange={(v) =>
                  setTone((v as "en" | "bn" | "banglish") || "en")
                }
              >
                <SelectTrigger className="mt-1 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="en">English</SelectItem>
                  <SelectItem value="bn">Bangla (বাংলা)</SelectItem>
                  <SelectItem value="banglish">Banglish</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Button
            type="button"
            disabled={generating || candidates.length === 0}
            onClick={() => void handleGenerate()}
            className="w-full"
          >
            {generating ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Sparkles className="size-4" />
            )}
            <span>Generate Offer Copy</span>
          </Button>

          {result && (
            <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <Badge variant={result.aiPowered ? "default" : "secondary"}>
                  {result.aiPowered
                    ? "AI Insight · Review before acting"
                    : "Rule-Based Fallback"}
                </Badge>
                <span className="font-bold text-indigo-900">
                  {result.discountPct}% Off Computed
                </span>
              </div>

              <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">
                    Facebook Offer Post
                  </span>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => void copyText("fb", result.facebookCopy)}
                  >
                    {copiedKey === "fb" ? (
                      <Check className="size-3 text-emerald-600" />
                    ) : (
                      <Copy className="size-3" />
                    )}
                    <span>{copiedKey === "fb" ? "Copied" : "Copy"}</span>
                  </Button>
                </div>
                <p className="whitespace-pre-line text-slate-700">
                  {result.facebookCopy}
                </p>
              </div>

              <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">
                    Instagram Caption
                  </span>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => void copyText("ig", result.instagramCopy)}
                  >
                    {copiedKey === "ig" ? (
                      <Check className="size-3 text-emerald-600" />
                    ) : (
                      <Copy className="size-3" />
                    )}
                    <span>{copiedKey === "ig" ? "Copied" : "Copy"}</span>
                  </Button>
                </div>
                <p className="whitespace-pre-line text-slate-700">
                  {result.instagramCopy}
                </p>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function PoGuardBanner({
  guard,
  loading,
  onRecheck,
}: {
  guard: AdminAiPoGuardDto | null;
  loading: boolean;
  onRecheck: () => void;
}) {
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-bold text-amber-900">
          <AlertTriangle className="size-4 text-amber-600" />
          <span>Admin-Only Pre-Send AI PO Guard</span>
          {guard && (
            <Badge variant={guard.aiPowered ? "default" : "secondary"}>
              {guard.aiPowered
                ? "AI Insight · Review before acting"
                : "Rule-Based Fallback"}
            </Badge>
          )}
        </div>
        <Button
          type="button"
          size="xs"
          variant="outline"
          disabled={loading}
          onClick={onRecheck}
        >
          {loading ? (
            <Loader2 className="size-3 animate-spin" />
          ) : (
            <RefreshCw className="size-3" />
          )}
          <span>Check PO</span>
        </Button>
      </div>

      {loading && !guard ? (
        <p className="text-amber-800">
          Checking requested PO quantities against 30D sales velocity...
        </p>
      ) : guard ? (
        <>
          <p className="text-amber-900">{guard.overallNote}</p>
          {guard.warnings.length > 0 && (
            <ul className="space-y-1">
              {guard.warnings.map((w, idx) => (
                <li
                  key={idx}
                  className={cn(
                    "rounded-lg border px-2.5 py-1.5 font-medium",
                    w.severity === "critical"
                      ? "border-rose-200 bg-rose-50 text-rose-800"
                      : "border-amber-200 bg-white text-amber-900",
                  )}
                >
                  <strong>{w.sku}:</strong> {w.reason}
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}
    </div>
  );
}
