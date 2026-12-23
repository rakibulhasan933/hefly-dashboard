"use client";

import * as React from "react";
import {
  Bot,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  User,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { useAdminCommand } from "@/components/admin/admin-command-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

interface CopilotMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  tools?: string[];
  aiPowered?: boolean;
}

const QUICK_PROMPTS = [
  "Today's summary",
  "High-risk pending orders",
  "Which sizes are running out?",
  "Best performing courier",
];

const TOOL_LABELS: Record<string, string> = {
  getRevenueStats: "Revenue stats",
  getPendingOrders: "Pending orders",
  getHighRiskOrders: "Risk signals",
  getCourierPerformance: "Courier metrics",
  getLowStockProducts: "Stock runway",
  getTopProducts: "Top products",
};

export function AiCopilotDrawer() {
  const { copilotOpen, setCopilotOpen, pendingPrompt, clearPendingPrompt } =
    useAdminCommand();

  const [messages, setMessages] = React.useState<CopilotMessage[]>([]);
  const [input, setInput] = React.useState("");
  const [streaming, setStreaming] = React.useState(false);
  const [activeTool, setActiveTool] = React.useState<string | null>(null);
  const scrollRef = React.useRef<HTMLDivElement | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);

  React.useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, streaming, activeTool]);

  const sendMessage = React.useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || streaming) return;

      const userMsg: CopilotMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        content: trimmed,
      };
      const assistantId = `a-${Date.now() + 1}`;
      const historyPayload = [...messages, userMsg].map((m) => ({
        role: m.role,
        content: m.content,
      }));

      setMessages((prev) => [
        ...prev,
        userMsg,
        { id: assistantId, role: "assistant", content: "", tools: [] },
      ]);
      setInput("");
      setStreaming(true);
      setActiveTool(null);

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch("/api/admin/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: historyPayload }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          let errMsg = "Failed to reach HeFly AI.";
          try {
            const errBody = (await res.json()) as { message?: string };
            if (errBody?.message) errMsg = errBody.message;
          } catch {
            // ignore
          }
          throw new Error(errMsg);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const frames = buffer.split("\n\n");
          buffer = frames.pop() ?? "";

          for (const frame of frames) {
            const lines = frame.split("\n");
            let eventType = "message";
            let dataRaw = "";
            for (const line of lines) {
              if (line.startsWith("event:")) {
                eventType = line.slice(6).trim();
              } else if (line.startsWith("data:")) {
                dataRaw += line.slice(5).trim();
              }
            }
            if (!dataRaw) continue;

            try {
              const parsed = JSON.parse(dataRaw) as Record<string, unknown>;
              if (eventType === "meta") {
                const aiPowered = Boolean(parsed.aiPowered);
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantId ? { ...m, aiPowered } : m,
                  ),
                );
              } else if (eventType === "tool") {
                const name = String(parsed.name ?? "");
                const status = String(parsed.status ?? "");
                if (status === "calling") {
                  setActiveTool(name);
                } else {
                  setActiveTool(null);
                  if (name) {
                    setMessages((prev) =>
                      prev.map((m) =>
                        m.id === assistantId
                          ? {
                              ...m,
                              tools: m.tools?.includes(name)
                                ? m.tools
                                : [...(m.tools ?? []), name],
                            }
                          : m,
                      ),
                    );
                  }
                }
              } else if (eventType === "text") {
                const delta = String(parsed.delta ?? "");
                if (delta) {
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === assistantId
                        ? { ...m, content: m.content + delta }
                        : m,
                    ),
                  );
                }
              } else if (eventType === "error") {
                const msg = String(parsed.message ?? "AI response interrupted.");
                toast.error(msg);
              }
            } catch {
              // ignore malformed SSE chunk
            }
          }
        }
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        const message =
          err instanceof Error ? err.message : "Could not get AI response.";
        toast.error(message);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId && !m.content
              ? { ...m, content: `Error: ${message}` }
              : m,
          ),
        );
      } finally {
        setStreaming(false);
        setActiveTool(null);
      }
    },
    [messages, streaming],
  );

  React.useEffect(() => {
    if (!copilotOpen || !pendingPrompt) return;
    const prompt = pendingPrompt;
    const timer = window.setTimeout(() => {
      clearPendingPrompt();
      void sendMessage(prompt);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [copilotOpen, pendingPrompt, clearPendingPrompt, sendMessage]);

  return (
    <Sheet open={copilotOpen} onOpenChange={setCopilotOpen}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-md p-0 flex flex-col bg-slate-50"
      >
        <SheetHeader className="bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-700 text-white border-b-0 px-5 py-4 pr-12">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
              <Sparkles className="size-4.5 text-white" strokeWidth={2} />
            </div>
            <div>
              <SheetTitle className="text-white text-base font-bold">
                Ask HeFly AI
              </SheetTitle>
              <SheetDescription className="text-indigo-100 text-xs">
                Live store analytics copilot (English &amp; বাংলা)
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        {/* Quick prompts & Clear */}
        <div className="border-b border-slate-200/80 bg-white px-4 py-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Quick Prompts
            </span>
            {messages.length > 0 && (
              <button
                type="button"
                disabled={streaming}
                onClick={() => setMessages([])}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"
              >
                <Trash2 className="size-3" strokeWidth={1.9} />
                <span>Clear</span>
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={streaming}
                onClick={() => void sendMessage(q)}
                className="rounded-full border border-indigo-200/80 bg-indigo-50/70 px-3 py-1 text-xs font-medium text-indigo-700 transition-colors hover:bg-indigo-100 disabled:opacity-50 cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Messages */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-4 space-y-4"
        >
          {messages.length === 0 ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 text-center space-y-2.5 shadow-2xs">
              <div className="mx-auto inline-flex size-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Bot className="size-5" strokeWidth={1.9} />
              </div>
              <p className="text-sm font-bold text-slate-900">
                Your live HeFly operations assistant
              </p>
              <p className="text-xs text-slate-500 leading-relaxed">
                Ask about today&apos;s revenue, flagged COD orders, courier
                success rates, or low-stock variants in English or Bangla.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={cn(
                    "flex gap-2.5",
                    isUser ? "justify-end" : "justify-start",
                  )}
                >
                  {!isUser && (
                    <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-2xs">
                      <Sparkles className="size-3.5" strokeWidth={2} />
                    </div>
                  )}

                  <div
                    className={cn(
                      "max-w-[85%] space-y-1.5 rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-2xs",
                      isUser
                        ? "bg-indigo-600 text-white rounded-br-sm"
                        : "border border-slate-200/80 bg-white text-slate-800 rounded-bl-sm",
                    )}
                  >
                    {!isUser && msg.tools && msg.tools.length > 0 && (
                      <div className="flex flex-wrap gap-1 pb-1">
                        {msg.tools.map((t) => (
                          <span
                            key={t}
                            className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600"
                          >
                            <Wrench className="size-2.5" strokeWidth={2} />
                            {TOOL_LABELS[t] ?? t}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="whitespace-pre-wrap">
                      {msg.content || (
                        <span className="inline-flex items-center gap-1.5 text-slate-400">
                          <Loader2 className="size-3.5 animate-spin" />
                          <span>
                            {activeTool
                              ? `Checking ${TOOL_LABELS[activeTool] ?? activeTool}...`
                              : "Thinking..."}
                          </span>
                        </span>
                      )}
                    </div>

                    {!isUser && msg.content && msg.aiPowered !== undefined && (
                      <div className="pt-1 flex justify-end">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                            msg.aiPowered
                              ? "bg-indigo-50 text-indigo-700"
                              : "bg-slate-100 text-slate-500",
                          )}
                        >
                          {msg.aiPowered ? "Vercel AI SDK" : "Live DB Rules"}
                        </span>
                      </div>
                    )}
                  </div>

                  {isUser && (
                    <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-700">
                      <User className="size-3.5" strokeWidth={2} />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="border-t border-slate-200/80 bg-white p-3.5 flex items-center gap-2"
        >
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about orders, couriers, stock..."
            disabled={streaming}
            className="flex-1"
          />
          <Button
            type="submit"
            disabled={streaming || !input.trim()}
            size="icon"
            aria-label="Send message"
            className="shrink-0 bg-indigo-600 hover:bg-indigo-700"
          >
            {streaming ? (
              <Loader2 className="size-4 animate-spin" strokeWidth={2} />
            ) : (
              <Send className="size-4" strokeWidth={2} />
            )}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
