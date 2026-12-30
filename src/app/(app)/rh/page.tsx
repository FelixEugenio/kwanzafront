"use client";

import Link from "next/link";
import { AlertTriangle, CalendarDays, Users, UserX, Wallet } from "lucide-react";
import { Cartao, CabecalhoPagina, Indicador } from "@/components/ui";
import { ErroCarga, dia } from "@/components/rh/comuns";
import { rh } from "@/services/api/rh";
import { useApi } from "@/lib/useApi";

export default function PainelRh() {
  const { dados, erro, aCarregar, recarregar } = useApi(() => rh.painel(), []);
  return (
    <>
      <CabecalhoPagina titulo="Recursos Humanos" descricao="Visão geral da equipa, férias, faltas e processamento salarial." />
      {erro && <ErroCarga erro={erro} aoTentar={recarregar} />}
      {aCarregar && !dados && <p className="text-sm text-slate-500">A carregar…</p>}
      {dados && (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Indicador rotulo="Funcionários ativos" valor={String(dados.funcionariosAtivos)} icone={<Users className="h-5 w-5" />} />
            <Indicador rotulo="Férias por aprovar" valor={String(dados.feriasPendentes)} icone={<CalendarDays className="h-5 w-5" />} tom={dados.feriasPendentes ? "amarelo" : "cinza"} />
            <Indicador rotulo="Dias de falta neste mês" valor={String(dados.faltasNoMes)} icone={<UserX className="h-5 w-5" />} tom={dados.faltasNoMes ? "vermelho" : "cinza"} />
            <Indicador
              rotulo="Folha do mês"
              valor={dados.folhaDoMes ? dados.folhaDoMes.estado : "Não criada"}
              icone={<Wallet className="h-5 w-5" />}
              tom={dados.folhaDoMes ? "azul" : "cinza"}
            />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Cartao>
              <h2 className="border-b border-slate-100 px-5 py-3.5 text-sm font-semibold text-slate-900">De férias hoje</h2>
              {dados.emFeriasHoje.length === 0 ? (
                <p className="px-5 py-4 text-sm text-slate-500">Ninguém de férias hoje.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {dados.emFeriasHoje.map((f) => (
                    <li key={f.funcionarioId} className="flex justify-between px-5 py-2.5 text-sm">
                      <span>{f.nome}</span>
                      <span className="text-slate-500">até {dia(f.ate)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Cartao>
            <Cartao>
              <h2 className="flex items-center gap-2 border-b border-slate-100 px-5 py-3.5 text-sm font-semibold text-slate-900">
                <AlertTriangle className="h-4 w-4 text-amber-600" /> Contratos a terminar (60 dias)
              </h2>
              {dados.contratosATerminar.length === 0 ? (
                <p className="px-5 py-4 text-sm text-slate-500">Nenhum contrato a terminar.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {dados.contratosATerminar.map((c) => (
                    <li key={c.id} className="flex justify-between px-5 py-2.5 text-sm">
                      <span>{c.nome} ({c.codigo})</span>
                      <span className="text-slate-500">{dia(c.fim)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Cartao>
          </div>
          <p className="mt-4 text-sm text-slate-600">
            Comece por <Link href="/rh/funcionarios" className="font-medium text-brand-700 underline">registar os funcionários</Link>, depois lance faltas, férias e horas extra e processe a{" "}
            <Link href="/rh/folha" className="font-medium text-brand-700 underline">folha salarial</Link>.
          </p>
        </>
      )}
    </>
  );
}
