"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function BotaoIcone({
  rotulo,
  aoClicar,
  desativado,
  perigo,
  children,
}: {
  rotulo: string;
  aoClicar: () => void;
  desativado?: boolean;
  perigo?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={rotulo}
      aria-label={rotulo}
      disabled={desativado}
      onClick={(e) => {
        e.stopPropagation();
        aoClicar();
      }}
      className={cn(
        "rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40",
        perigo && "text-red-600 hover:bg-red-50",
      )}
    >
      {children}
    </button>
  );
}
