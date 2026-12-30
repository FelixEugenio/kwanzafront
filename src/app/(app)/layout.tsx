"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/store/AuthProvider";

export default function AppLayout({ children }: { children: ReactNode }) {
  const { estado } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (estado === "anonimo") router.replace("/login");
  }, [estado, router]);

  // Em modo API ninguém vê páginas da aplicação sem sessão válida.
  if (estado === "a-carregar" || estado === "anonimo") {
    return <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-500">A verificar a sessão…</div>;
  }
  return <AppShell>{children}</AppShell>;
}
