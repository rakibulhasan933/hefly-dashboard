"use client";

import * as React from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, CheckCircle2, Loader2, Mail, Shield } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AdminApiError, adminAuthFetch } from "@/lib/api";

const forgotSchema = z.object({
  email: z.string().trim().email("Enter a valid admin email"),
});
type ForgotFormValues = z.infer<typeof forgotSchema>;

export default function AdminForgotPasswordPage() {
  const [submittedEmail, setSubmittedEmail] = React.useState<string | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = React.useState(0);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotFormValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: "" },
  });

  React.useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const t = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [cooldownSeconds]);

  const sendRequest = async (email: string) => {
    try {
      const res = await adminAuthFetch<{ message: string }>("/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: email.toLowerCase() }),
      });
      setSubmittedEmail(email.toLowerCase());
      setCooldownSeconds(60);
      toast.success(res.message);
    } catch (err) {
      toast.error(
        err instanceof AdminApiError
          ? err.message
          : "Unable to send reset request right now.",
      );
    }
  };

  const onSubmit = async (values: ForgotFormValues) => {
    await sendRequest(values.email);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-lg space-y-6">
        <div className="flex items-center gap-3.5 border-b border-slate-100 pb-4">
          <div className="inline-flex size-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
            <Shield className="size-5" strokeWidth={2} />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
              Account Recovery
            </p>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
              Reset Admin Password
            </h1>
          </div>
        </div>

        {submittedEmail ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900 space-y-1.5">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="size-4 text-emerald-600" strokeWidth={2} />
                <span>Check your inbox</span>
              </div>
              <p className="leading-relaxed">
                If an account exists for <strong>{submittedEmail}</strong>, a
                password reset link valid for 30 minutes has been sent.
              </p>
              <p className="text-[11px] text-emerald-800/90">
                {cooldownSeconds > 0
                  ? `You can request another link in ${cooldownSeconds}s.`
                  : "Still need a new link? You can resend now."}
              </p>
            </div>

            <Button
              type="button"
              variant="outline"
              disabled={cooldownSeconds > 0 || isSubmitting}
              onClick={() => void sendRequest(submittedEmail)}
              className="w-full"
            >
              <Mail className="size-4" strokeWidth={1.9} />
              <span>
                {cooldownSeconds > 0
                  ? `Resend link (${cooldownSeconds}s)`
                  : "Resend reset link"}
              </span>
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <p className="text-xs leading-relaxed text-slate-600">
              Enter your admin email address and we&apos;ll send a secure link
              to choose a new password.
            </p>

            <div>
              <Label htmlFor="forgot-email">Admin Email</Label>
              <Input
                id="forgot-email"
                type="email"
                autoComplete="email"
                placeholder="owner@hefly.example"
                className="mt-1.5"
                {...register("email")}
              />
              {errors.email && (
                <p className="mt-1 text-xs text-destructive">
                  {errors.email.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              size="lg"
              className="w-full"
            >
              {isSubmitting && (
                <Loader2 className="size-4 animate-spin" strokeWidth={2} />
              )}
              <span>{isSubmitting ? "Sending..." : "Send Reset Link"}</span>
            </Button>
          </form>
        )}

        <div className="border-t border-slate-100 pt-4 text-center">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600"
          >
            <ArrowLeft className="size-3.5" strokeWidth={2} />
            <span>Back to login</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
