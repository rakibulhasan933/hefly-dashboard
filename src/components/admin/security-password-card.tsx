"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AdminApiError, adminAuthFetch } from "@/lib/api";

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters")
      .max(128)
      .regex(/[A-Za-z]/, "Include at least one letter")
      .regex(/\d/, "Include at least one number"),
    confirmPassword: z.string().min(1, "Confirm your new password"),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: "New password and confirmation do not match",
    path: ["confirmPassword"],
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    message: "New password must be different from current password",
    path: ["newPassword"],
  });

type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

export function SecurityPasswordCard({
  onSuccess,
  compact = false,
}: {
  onSuccess?: () => void;
  compact?: boolean;
}) {
  const [showCurrent, setShowCurrent] = React.useState(false);
  const [showNew, setShowNew] = React.useState(false);
  const [showConfirm, setShowConfirm] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const watchedNew = watch("newPassword");
  const watchedConfirm = watch("confirmPassword");
  const hasLen = watchedNew.length >= 8;
  const hasLetter = /[A-Za-z]/.test(watchedNew);
  const hasDigit = /\d/.test(watchedNew);

  const onSubmit = async (values: ChangePasswordValues) => {
    setServerError(null);
    try {
      const res = await adminAuthFetch<{ message: string }>("/change-password", {
        method: "POST",
        body: JSON.stringify(values),
      });
      toast.success(
        res.message || "Password changed. Other sessions signed out.",
      );
      reset();
      onSuccess?.();
    } catch (err) {
      const msg =
        err instanceof AdminApiError
          ? err.message
          : "Unable to change password.";
      setServerError(msg);
      toast.error(msg);
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className={
        compact
          ? "space-y-4"
          : "max-w-xl rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-sm space-y-4"
      }
    >
      {!compact && (
        <div className="flex items-start gap-3 border-b border-slate-100 pb-3.5">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <KeyRound className="size-5" strokeWidth={2} />
          </span>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Change Admin Password
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Updating your password keeps this browser signed in and revokes all
              other active sessions.
            </p>
          </div>
        </div>
      )}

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
        <Label htmlFor="sec-cur-pw">Current Password</Label>
        <div className="relative mt-1.5">
          <Input
            id="sec-cur-pw"
            type={showCurrent ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter current password"
            className="pr-11"
            {...register("currentPassword")}
          />
          <button
            type="button"
            onClick={() => setShowCurrent((v) => !v)}
            aria-label={
              showCurrent ? "Hide current password" : "Show current password"
            }
            className="absolute inset-y-0 right-0 inline-flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
          >
            {showCurrent ? (
              <EyeOff className="size-4" strokeWidth={1.9} />
            ) : (
              <Eye className="size-4" strokeWidth={1.9} />
            )}
          </button>
        </div>
        {errors.currentPassword && (
          <p className="mt-1 text-xs text-destructive">
            {errors.currentPassword.message}
          </p>
        )}
      </div>

      <div>
        <Label htmlFor="sec-new-pw">New Password</Label>
        <div className="relative mt-1.5">
          <Input
            id="sec-new-pw"
            type={showNew ? "text" : "password"}
            autoComplete="new-password"
            placeholder="8+ chars with letters & numbers"
            className="pr-11"
            {...register("newPassword")}
          />
          <button
            type="button"
            onClick={() => setShowNew((v) => !v)}
            aria-label={showNew ? "Hide new password" : "Show new password"}
            className="absolute inset-y-0 right-0 inline-flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
          >
            {showNew ? (
              <EyeOff className="size-4" strokeWidth={1.9} />
            ) : (
              <Eye className="size-4" strokeWidth={1.9} />
            )}
          </button>
        </div>
        <div className="mt-1.5 flex flex-wrap gap-2 text-[11px]">
          <span className={hasLen ? "text-emerald-700 font-medium" : "text-slate-400"}>
            8+ chars
          </span>
          <span className={hasLetter ? "text-emerald-700 font-medium" : "text-slate-400"}>
            · Letter
          </span>
          <span className={hasDigit ? "text-emerald-700 font-medium" : "text-slate-400"}>
            · Number
          </span>
        </div>
        {errors.newPassword && (
          <p className="mt-1 text-xs text-destructive">
            {errors.newPassword.message}
          </p>
        )}
      </div>

      <div>
        <Label htmlFor="sec-conf-pw">Confirm New Password</Label>
        <div className="relative mt-1.5">
          <Input
            id="sec-conf-pw"
            type={showConfirm ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Re-enter new password"
            className="pr-11"
            {...register("confirmPassword")}
          />
          <button
            type="button"
            onClick={() => setShowConfirm((v) => !v)}
            aria-label={
              showConfirm ? "Hide confirm password" : "Show confirm password"
            }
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

      <div className="flex justify-end pt-1">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && (
            <Loader2 className="size-4 animate-spin" strokeWidth={2} />
          )}
          <span>{isSubmitting ? "Updating..." : "Update Password"}</span>
        </Button>
      </div>
    </form>
  );
}
