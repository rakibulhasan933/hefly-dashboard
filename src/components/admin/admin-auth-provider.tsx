"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { adminAuthFetch } from "@/lib/api";
import type { AdminUserDto } from "@/lib/contracts";

interface AdminAuthContextValue {
  user: AdminUserDto | null;
  loading: boolean;
  refreshAdmin: () => Promise<AdminUserDto | null>;
  setUser: React.Dispatch<React.SetStateAction<AdminUserDto | null>>;
  logout: () => Promise<void>;
}

const AdminAuthContext = React.createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = React.useState<AdminUserDto | null>(null);
  const [loading, setLoading] = React.useState(true);

  const refreshAdmin = React.useCallback(async () => {
    try {
      const data = await adminAuthFetch<{ user: AdminUserDto | null }>("/me");
      setUser(data.user ?? null);
      return data.user ?? null;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    adminAuthFetch<{ user: AdminUserDto | null }>("/me")
      .then((data) => {
        if (active) setUser(data.user ?? null);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const logout = React.useCallback(async () => {
    try {
      await adminAuthFetch<{ ok: boolean }>("/logout", { method: "POST" });
    } finally {
      setUser(null);
      toast.success("Signed out");
      router.replace("/login");
    }
  }, [router]);

  const value = React.useMemo<AdminAuthContextValue>(
    () => ({
      user,
      loading,
      refreshAdmin,
      setUser,
      logout,
    }),
    [user, loading, refreshAdmin, logout],
  );

  return (
    <AdminAuthContext.Provider value={value}>
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = React.useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error("useAdminAuth must be used within AdminAuthProvider");
  }
  return ctx;
}
