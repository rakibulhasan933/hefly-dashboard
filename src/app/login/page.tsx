"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, Shield } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { useAdminAuth } from "@/components/admin/admin-auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AdminApiError, adminAuthFetch } from "@/lib/api";
import type { AdminUserDto } from "@/lib/contracts";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid admin email"),
  password: z.string().min(1, "Enter your password"),
});
type LoginFormValues = z.infer<typeof loginSchema>;

function ResetSuccessNotice() {
  const sp = useSearchParams();
  if (sp.get("reset") !== "1") return null;
  return (
    <div
      role="status"
      className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800"
    >
      <CheckCircle2 className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
      <span>Password updated. Sign in with your new password.</span>
    </div>
  );
}

export default function AdminLoginPage() {
  const router = useRouter();
  const { user, loading, setUser } = useAdminAuth();
  const [showPass, setShowPass] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  React.useEffect(() => {
    if (!loading && user) {
      router.replace(user.role === "staff" ? "/orders" : "/");
    }
  }, [loading, user, router]);

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const res = await adminAuthFetch<{ user: AdminUserDto }>("/login", {
        method: "POST",
        body: JSON.stringify({
          email: values.email.toLowerCase(),
          password: values.password,
        }),
      });
      setUser(res.user);
      toast.success(`Welcome back, ${res.user.name}`);
      router.replace(res.user.role === "staff" ? "/orders" : "/");
    } catch (err) {
      const msg =
        err instanceof AdminApiError ? err.message : "Invalid credentials.";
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
              Operations
            </p>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
              HeFly Admin Sign In
            </h1>
          </div>
        </div>

        {!serverError && (
          <React.Suspense fallback={null}>
            <ResetSuccessNotice />
          </React.Suspense>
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

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <Label htmlFor="admin-email">Email</Label>
            <Input
              id="admin-email"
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

          <div>
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="admin-password">Password</Label>
              <Link
                href="/forgot-password"
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative mt-1.5">
              <Input
                id="admin-password"
                type={showPass ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                className="pr-11"
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 inline-flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
              >
                {showPass ? (
                  <EyeOff className="size-4" strokeWidth={1.9} />
                ) : (
                  <Eye className="size-4" strokeWidth={1.9} />
                )}
              </button>
            </div>
            {errors.password && (
              <p className="mt-1 text-xs text-destructive">
                {errors.password.message}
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
            <span>{isSubmitting ? "Signing In..." : "Sign In"}</span>
          </Button>
        </form>
      </div>
    </div>
  );
}
