"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Briefcase, Lock } from "lucide-react";
import { useStore } from "@/store/StoreProvider";
import { Aviso, EstadoVazio } from "@/components/ui";
import { modoApi } from "@/services/api/config";
import { rh } from "@/services/api/rh";
import { useApi } from "@/lib/useApi";
import { cn } from "@/lib/cn";
import type { Permissao } from "@/lib/types";

const SEPARADORES: { href: string; nome: string; permissao?: Permissao }[] = [
  { href: "/rh", nome: "Painel" },
  { href: "/rh/funcionarios", nome: "Funcionários" },
  { href: "/rh/ferias", nome: "Férias" },
  { href: "/rh/ausencias", nome: "Faltas e folgas" },
  { href: "/rh/lancamentos", nome: "Horas extra e ajustes", permissao: "rh.salarios" },
  { href: "/rh/folha", nome: "Folha salarial", permissao: "rh.salarios" },
  { href: "/rh/parametros", nome: "Parâmetros legais", permissao: "rh.salarios" },
];

export default function RhLayout({ children }: { children: ReactNode }) {
  const { pode } = useStore();
  const pathname = usePathname();
  const { dados: params } = useApi(() => (modoApi && pode("rh.ver") ? rh.parametros() : Promise.resolve(null)), []);

  if (!modoApi) {
    return (
      <EstadoVazio
        icone={<Briefcase className="h-6 w-6" />}
        titulo="Recursos Humanos requer o servidor"
        descricao="Este módulo grava dados sensíveis (salários, recibos) e por isso só funciona ligado ao backend. Defina NEXT_PUBLIC_API_URL e inicie sessão."
      />
    );
  }
  if (!pode("rh.ver")) {
    return <EstadoVazio icone={<Lock className="h-6 w-6" />} titulo="Sem permissão" descricao="O seu perfil não tem acesso a Recursos Humanos (permissão rh.ver)." />;
  }

  return (
    <>
      <nav aria-label="Recursos Humanos" className="nao-imprimir mb-4 flex flex-wrap gap-1 border-b border-slate-200">
        {SEPARADORES.filter((s) => !s.permissao || pode(s.permissao)).map((s) => {
          const ativo = s.href === "/rh" ? pathname === "/rh" : pathname.startsWith(s.href);
          return (
            <Link
              key={s.href}
              href={s.href}
              aria-current={ativo ? "page" : undefined}
              className={cn("-mb-px border-b-2 px-3 py-2 text-sm font-medium", ativo ? "border-brand-700 text-brand-800" : "border-transparent text-slate-600 hover:text-slate-900")}
            >
              {s.nome}
            </Link>
          );
        })}
      </nav>
      {params?.aviso && (
        <div className="nao-imprimir mb-4">
          <Aviso tom="amarelo" titulo="Valores legais por validar">
            {params.aviso}{" "}
            {pode("rh.salarios") && (
              <Link href="/rh/parametros" className="font-medium underline">
                Ver parâmetros
              </Link>
            )}
          </Aviso>
        </div>
      )}
      {children}
    </>
  );
}
