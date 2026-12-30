"use client";

import type { ReactNode } from "react";
import { Aviso, Botao, Distintivo } from "@/components/ui";
import { dataCurta, kz } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import { rh, type Funcionario } from "@/services/api/rh";

/** Funcionários ativos para os seletores. */
export function useFuncionariosAtivos() {
  return useApi(async () => (await rh.funcionarios({ ativo: "true" })).itens, []);
}

export function ErroCarga({ erro, aoTentar }: { erro: string; aoTentar: () => void }) {
  return (
    <Aviso tom="vermelho" titulo="Não foi possível carregar">
      <span>{erro} </span>
      <Botao tamanho="sm" variante="secundario" onClick={aoTentar}>
        Tentar novamente
      </Botao>
    </Aviso>
  );
}

export const kzTxt = (v: string | number | undefined | null) => kz(Number(v ?? 0));
export const dia = (iso: string | null | undefined) => (iso ? dataCurta(iso) : "—");

export function nomeFunc(f: { nome: string; codigo: string } | undefined, fallback = "—") {
  return f ? `${f.nome} (${f.codigo})` : fallback;
}

const TOM_ESTADO: Record<string, "verde" | "amarelo" | "vermelho" | "cinza" | "azul"> = {
  PEDIDA: "amarelo", APROVADA: "verde", REJEITADA: "vermelho", CANCELADA: "cinza", RASCUNHO: "amarelo", FECHADO: "azul", PAGO: "verde",
};
const ROTULO_ESTADO: Record<string, string> = { PEDIDA: "Pedida", APROVADA: "Aprovada", REJEITADA: "Rejeitada", CANCELADA: "Cancelada", RASCUNHO: "Rascunho", FECHADO: "Fechada", PAGO: "Paga" };
export const EstadoDistintivo = ({ estado }: { estado: string }): ReactNode => <Distintivo tom={TOM_ESTADO[estado] ?? "cinza"}>{ROTULO_ESTADO[estado] ?? estado}</Distintivo>;

export function SeletorFuncionario({ funcionarios, valor, aoMudar, rotulo = "Funcionário" }: { funcionarios: Funcionario[]; valor: string; aoMudar: (v: string) => void; rotulo?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-700">{rotulo} *</span>
      <select value={valor} onChange={(e) => aoMudar(e.target.value)} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm">
        <option value="">Selecione…</option>
        {funcionarios.map((f) => (
          <option key={f.id} value={f.id}>
            {f.nome} ({f.codigo})
          </option>
        ))}
      </select>
    </label>
  );
}
