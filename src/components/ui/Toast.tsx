"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle, X } from "lucide-react";

type Tipo = "sucesso" | "erro" | "aviso" | "info";
interface Aviso {
  id: number;
  tipo: Tipo;
  msg: string;
}

interface ToastApi {
  sucesso(msg: string): void;
  erro(msg: string): void;
  aviso(msg: string): void;
  info(msg: string): void;
}

const Ctx = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const c = useContext(Ctx);
  if (!c) throw new Error("useToast deve ser usado dentro de <ToastProvider>");
  return c;
}

const estilos: Record<Tipo, string> = {
  sucesso: "border-green-200 bg-green-50 text-green-900",
  erro: "border-red-200 bg-red-50 text-red-900",
  aviso: "border-amber-200 bg-amber-50 text-amber-900",
  info: "border-sky-200 bg-sky-50 text-sky-900",
};
const icones = { sucesso: CheckCircle2, erro: XCircle, aviso: AlertTriangle, info: Info };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);

  const remover = useCallback((id: number) => setAvisos((a) => a.filter((x) => x.id !== id)), []);
  const adicionar = useCallback(
    (tipo: Tipo, msg: string) => {
      const id = Date.now() + Math.random();
      setAvisos((a) => [...a.slice(-3), { id, tipo, msg }]);
      setTimeout(() => remover(id), tipo === "erro" ? 6500 : 4000);
    },
    [remover],
  );

  const api = useMemo<ToastApi>(
    () => ({
      sucesso: (m) => adicionar("sucesso", m),
      erro: (m) => adicionar("erro", m),
      aviso: (m) => adicionar("aviso", m),
      info: (m) => adicionar("info", m),
    }),
    [adicionar],
  );

  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="nao-imprimir pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4 sm:items-end sm:pr-6" aria-live="polite">
        {avisos.map((a) => {
          const Icone = icones[a.tipo];
          return (
            <div
              key={a.id}
              role={a.tipo === "erro" ? "alert" : "status"}
              className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-pop ${estilos[a.tipo]}`}
            >
              <Icone className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <p className="flex-1">{a.msg}</p>
              <button onClick={() => remover(a.id)} aria-label="Fechar aviso" className="opacity-60 hover:opacity-100">
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}
