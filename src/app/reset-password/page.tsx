"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Shield,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AdminApiError, adminAuthFetch } from "@/lib/api";

const resetSchema = z
  .object({
    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128)
      .regex(/[A-Za-z]/, "Include at least one letter")
      .regex(/\d/, "Include at least one number"),
    confirmPassword: z.string().min(1, "Confirm your new password"),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type ResetFormValues = z.infer<typeof resetSchema>;

function ResetPasswordInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const token = (sp.get("token") || "").trim();

  const [checking, setChecking] = React.useState(true);
  const [tokenValid, setTokenValid] = React.useState(false);
  const [showNew, setShowNew] = React.useState(false);
  const [showConfirm, setShowConfirm] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ResetFormValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { newPassword: "", confirmPassword: "" },
  });

  const watchedNew = watch("newPassword");
  const watchedConfirm = watch("confirmPassword");

  React.useEffect(() => {
    let active = true;
    if (!token || token.length < 16) {
      setTokenValid(false);
      setChecking(false);
      return;
    }

    adminAuthFetch<{ valid: boolean }>(
      `/reset-password/verify?token=${encodeURIComponent(token)}`,
    )
      .then((res) => {
        if (active) setTokenValid(Boolean(res.valid));
      })
      .catch(() => {
        if (active) setTokenValid(false);
      })
      .finally(() => {
        if (active) setChecking(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const onSubmit = async (values: ResetFormValues) => {
    setServerError(null);
    try {
      const res = await adminAuthFetch<{ message: string }>("/reset-password", {
        method: "POST",
        body: JSON.stringify({
          token,
          newPassword: values.newPassword,
          confirmPassword: values.confirmPassword,
        }),
      });
      toast.success(res.message || "Password updated.");
      router.replace("/login?reset=1");
    } catch (err) {
      const msg =
        err instanceof AdminApiError
          ? err.message
          : "Unable to reset password.";
      setServerError(msg);
      toast.error(msg);
    }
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
              Account Security
            </p>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
              Choose New Password
            </h1>
          </div>
        </div>

        {checking ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-500">
            <Loader2 className="size-4 animate-spin text-indigo-600" strokeWidth={2} />
            <span>Verifying reset link...</span>
          </div>
        ) : !tokenValid ? (
          <div className="space-y-4">
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 space-y-1.5"
            >
              <div className="flex items-center gap-2 font-bold">
                <AlertCircle className="size-4 shrink-0" strokeWidth={2} />
                <span>Invalid or expired reset link</span>
              </div>
              <p className="leading-relaxed">
                This password reset link may have expired (30-minute limit) or
                already been used. Request a fresh link to continue.
              </p>
            </div>
            <Button
              nativeButton={false}
              render={<Link href="/forgot-password" />}
              size="lg"
              className="w-full"
            >
              Request New Reset Link
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {serverError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
                <span>{serverError}</span>
              </div>
            )}

            <div>
              <Label htmlFor="reset-new-pw">New Password</Label>
              <div className="relative mt-1.5">
                <Input
                  id="reset-new-pw"
                  type={showNew ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  className="pr-11"
                  {...register("newPassword")}
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  aria-label={showNew ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 inline-flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
                >
                  {showNew ? (
                    <EyeOff className="size-4" strokeWidth={1.9} />
                  ) : (
                    <Eye className="size-4" strokeWidth={1.9} />
                  )}
                </button>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Use 8+ characters with at least one letter and one number.
              </p>
              {errors.newPassword && (
                <p className="mt-1 text-xs text-destructive">
                  {errors.newPassword.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="reset-confirm-pw">Confirm New Password</Label>
              <div className="relative mt-1.5">
                <Input
                  id="reset-confirm-pw"
                  type={showConfirm ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Repeat new password"
                  className="pr-11"
                  {...register("confirmPassword")}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={showConfirm ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 inline-flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
                >
                  {showConfirm ? (
                    <EyeOff className="size-4" strokeWidth={1.9} />
                  ) : (
                    <Eye className="size-4" strokeWidth={1.9} />
                  )}
                </button>
              </div>
              {watchedConfirm && watchedNew === watchedConfirm && !errors.confirmPassword && (
                <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                  <CheckCircle2 className="size-3.5" strokeWidth={2} />
                  Passwords match
                </p>
              )}
              {errors.confirmPassword && (
                <p className="mt-1 text-xs text-destructive">
                  {errors.confirmPassword.message}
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
              <span>{isSubmitting ? "Updating..." : "Update Password"}</span>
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

export default function AdminResetPasswordPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6 text-xs text-slate-500">
          Loading...
        </div>
      }
    >
      <ResetPasswordInner />
    </React.Suspense>
  );
}
