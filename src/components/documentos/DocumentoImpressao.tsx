"use client";

import { useMemo, type ReactNode } from "react";
import { useStore } from "@/store/StoreProvider";
import { cn } from "@/lib/cn";
import { dataHora, kz, numero } from "@/lib/format";
import { NOMES_TIPO_DOCUMENTO, totaisLinhas, totalLinha } from "@/lib/calc";
import { nomeUtilizador } from "@/lib/selectors";
import type { Documento } from "@/lib/types";

export type FormatoImpressao = "a4" | "termico";

/** Abre a página de impressão (sem sidebar) numa nova janela e dispara a impressão. */
export function abrirImpressao(id: string, formato: FormatoImpressao) {
  if (typeof window === "undefined") return;
  window.open(`/imprimir/${encodeURIComponent(id)}?formato=${formato}&auto=1`, "_blank");
}

function Par({ a, b, forte, className }: { a: ReactNode; b: ReactNode; forte?: boolean; className?: string }) {
  return (
    <div className={cn("flex justify-between gap-3", forte && "font-bold", className)}>
      <span>{a}</span>
      <span className="text-right tabular-nums">{b}</span>
    </div>
  );
}

function rotuloTaxa(pct: number) {
  return pct === 0 ? "Isento (0%)" : `Taxa ${numero(pct, pct % 1 === 0 ? 0 : 2)}%`;
}

export function DocumentoImpressao({ doc, formato }: { doc: Documento; formato: FormatoImpressao }) {
  const { db } = useStore();
  const cfg = db.config;
  const t = formato === "termico";
  const cliente = doc.clienteId ? db.clientes.find((c) => c.id === doc.clienteId) : undefined;
  const origem = doc.referenciaId ? db.documentos.find((d) => d.id === doc.referenciaId) : undefined;
  const temLinhas = doc.linhas.length > 0;
  const tot = useMemo(() => totaisLinhas(doc.linhas), [doc.linhas]);
  const larg = cfg.larguraTermica === 58 ? "papel-termico-58" : "papel-termico-80";
  const mostrarLogo = cfg.mostrarLogotipoDocumento && !!cfg.logotipo;
  const titulo = NOMES_TIPO_DOCUMENTO[doc.tipo];
  const linhaSep = <hr className={cn("my-2 border-dashed", t ? "border-slate-500" : "border-slate-300")} />;

  const classeBase = t
    ? cn(larg, "bg-white px-2 py-3 font-mono text-[10.5px] leading-snug text-black")
    : "min-h-[297mm] w-[210mm] bg-white p-[14mm] text-[12px] leading-relaxed text-slate-900 print:min-h-0 print:w-full print:p-0";

  return (
    <article className={cn("area-impressao mx-auto", classeBase)} aria-label={`${titulo} ${doc.numero}`}>
      {/* Cabeçalho da empresa */}
      <header className={cn(t ? "text-center" : "flex items-start justify-between gap-6")}>
        <div className={cn(t && "flex flex-col items-center")}>
          {mostrarLogo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cfg.logotipo} alt="Logótipo" className={cn("mb-1 object-contain", t ? "h-10" : "h-16")} />
          )}
          <p className={cn("font-bold", t ? "text-[12px]" : "text-lg")}>{cfg.nomeComercial}</p>
          <p>{cfg.razaoSocial}</p>
          <p>
            {cfg.endereco}
            {cfg.municipio ? `, ${cfg.municipio}` : ""}
            {cfg.provincia ? ` (${cfg.provincia})` : ""}
          </p>
          {(cfg.telefone || cfg.email) && (
            <p>
              {cfg.telefone}
              {cfg.telefone && cfg.email ? " · " : ""}
              {cfg.email}
            </p>
          )}
          {cfg.mostrarNifDocumento && cfg.nif && <p className="font-semibold">NIF: {cfg.nif}</p>}
        </div>
        {!t && (
          <div className="text-right">
            <p className="text-xl font-bold uppercase tracking-wide">{titulo}</p>
            <p className="text-base font-semibold">{doc.numero}</p>
            <p>{dataHora(doc.data)}</p>
          </div>
        )}
      </header>

      {t && (
        <>
          {linhaSep}
          <div className="text-center">
            <p className="text-[12px] font-bold uppercase">{titulo}</p>
            <p className="font-semibold">{doc.numero}</p>
            <p>{dataHora(doc.data)}</p>
          </div>
        </>
      )}

      {doc.estado !== "Paga" && (
        <p
          className={cn(
            "my-2 border-2 px-2 py-1 text-center font-bold uppercase",
            doc.estado === "Anulada" ? "border-red-600 text-red-700" : "border-amber-600 text-amber-800",
          )}
        >
          {doc.estado === "Anulada" ? "Documento anulado" : "Pendente de pagamento"}
        </p>
      )}

      {linhaSep}

      {/* Cliente e referências */}
      <section className={cn(!t && "grid grid-cols-2 gap-6")}>
        <div>
          <p className="font-semibold uppercase text-slate-600">Cliente</p>
          <p className="font-semibold">{cliente ? cliente.nome : "Cliente ocasional"}</p>
          {cliente?.nif && <p>NIF: {cliente.nif}</p>}
          {cliente?.endereco && <p>{cliente.endereco}</p>}
        </div>
        <div className={cn(!t && "text-right")}>
          {origem && (
            <p>
              Referente ao documento: <span className="font-semibold">{origem.numero}</span>
            </p>
          )}
          {doc.tipo === "nota-credito" && doc.motivo && (
            <p>
              Motivo: <span className="font-semibold">{doc.motivo}</span>
            </p>
          )}
          <p>Operador: {nomeUtilizador(db, doc.utilizadorId)}</p>
        </div>
      </section>

      {linhaSep}

      {/* Linhas */}
      {temLinhas ? (
        t ? (
          <ul>
            {doc.linhas.map((l, i) => (
              <li key={`${l.produtoId}-${i}`} className="mb-1">
                <p className="font-semibold">{l.nome}</p>
                <Par a={`${numero(l.qtd, l.qtd % 1 === 0 ? 0 : 2)} x ${kz(l.preco)}`} b={kz(totalLinha(l))} />
                {l.desconto > 0 && <Par a="  Desconto" b={`-${kz(l.desconto)}`} />}
              </li>
            ))}
          </ul>
        ) : (
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b-2 border-slate-800 text-[11px] uppercase">
                <th className="py-1.5">Descrição</th>
                <th className="py-1.5 text-right">Qtd.</th>
                <th className="py-1.5 text-right">Preço unit.</th>
                <th className="py-1.5 text-right">Desconto</th>
                <th className="py-1.5 text-right">Taxa</th>
                <th className="py-1.5 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {doc.linhas.map((l, i) => (
                <tr key={`${l.produtoId}-${i}`} className="border-b border-slate-200">
                  <td className="py-1.5">
                    {l.nome}
                    <span className="block text-[10px] text-slate-500">{l.codigo}</span>
                  </td>
                  <td className="py-1.5 text-right tabular-nums">{numero(l.qtd, l.qtd % 1 === 0 ? 0 : 2)}</td>
                  <td className="py-1.5 text-right tabular-nums">{kz(l.preco)}</td>
                  <td className="py-1.5 text-right tabular-nums">{l.desconto > 0 ? kz(l.desconto) : "—"}</td>
                  <td className="py-1.5 text-right">{l.taxaPct === 0 ? "Isento" : `${numero(l.taxaPct, 0)}%`}</td>
                  <td className="py-1.5 text-right font-medium tabular-nums">{kz(totalLinha(l))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )
      ) : (
        <p className="py-1">
          {doc.tipo === "recibo"
            ? `Recebemos o valor de ${kz(doc.total)}${origem ? ` referente à fatura ${origem.numero}` : ""}.`
            : "Sem linhas de produtos."}
        </p>
      )}

      {linhaSep}

      {/* Totais */}
      <section className={cn(!t && "ml-auto w-80")}>
        {temLinhas && <Par a="Subtotal" b={kz(tot.subtotal)} />}
        {temLinhas && tot.desconto > 0 && <Par a="Descontos" b={`-${kz(tot.desconto)}`} />}
        {temLinhas && <Par a="Total sem imposto" b={kz(tot.incidencia)} />}
        {temLinhas && <Par a="Imposto incluído" b={kz(tot.imposto)} />}
        <Par a={doc.tipo === "nota-credito" ? "VALOR CREDITADO" : "TOTAL"} b={kz(doc.total)} forte className={cn(t ? "mt-1 text-[12px]" : "mt-1 border-t-2 border-slate-800 pt-1 text-base")} />
      </section>

      {/* Resumo de impostos */}
      {temLinhas && tot.resumoImpostos.length > 0 && (
        <section className="mt-3">
          <p className="font-semibold uppercase text-slate-600">Resumo de impostos</p>
          {t ? (
            tot.resumoImpostos.map((r) => (
              <div key={r.taxaPct} className="mb-0.5">
                <Par a={rotuloTaxa(r.taxaPct)} b={`Imp. ${kz(r.imposto)}`} />
                <Par a="  Incidência" b={kz(r.incidencia)} />
              </div>
            ))
          ) : (
            <table className="mt-1 w-80 border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-400 text-[11px] uppercase">
                  <th className="py-1">Taxa</th>
                  <th className="py-1 text-right">Incidência</th>
                  <th className="py-1 text-right">Imposto</th>
                  <th className="py-1 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {tot.resumoImpostos.map((r) => (
                  <tr key={r.taxaPct} className="border-b border-slate-100">
                    <td className="py-1">{rotuloTaxa(r.taxaPct)}</td>
                    <td className="py-1 text-right tabular-nums">{kz(r.incidencia)}</td>
                    <td className="py-1 text-right tabular-nums">{kz(r.imposto)}</td>
                    <td className="py-1 text-right tabular-nums">{kz(r.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="mt-1 text-[10px] text-slate-500">Taxas e isenções: devem ser configuradas conforme a legislação aplicável.</p>
        </section>
      )}

      {/* Pagamentos */}
      <section className="mt-3">
        <p className="font-semibold uppercase text-slate-600">Pagamento</p>
        {doc.pagamentos.length === 0 ? (
          <p>{doc.estado === "Pendente" ? "Pagamento a prazo: por receber." : "—"}</p>
        ) : (
          doc.pagamentos.map((p, i) => (
            <div key={i} className="mb-0.5">
              <Par a={p.metodo} b={kz(p.valor)} />
              {(p.entidade || p.referencia) && (
                <p className="text-[10px] text-slate-600">
                  Entidade {p.entidade ?? "—"} · Referência {p.referencia ?? "—"}
                  {p.origemGateway === "simulado" ? " (simulação)" : ""}
                </p>
              )}
            </div>
          ))
        )}
        {doc.pagamentos.length === 1 && doc.pagamentos[0].metodo === "Dinheiro" && doc.recebido > 0 && (
          <>
            <Par a="Valor recebido" b={kz(doc.recebido)} />
            <Par a="Troco" b={kz(doc.troco)} />
          </>
        )}
      </section>

      {linhaSep}

      <footer className="text-center">
        {cfg.rodapeDocumento && <p>{cfg.rodapeDocumento}</p>}
        <p className="mt-2 border-2 border-slate-800 px-2 py-1 font-bold uppercase">Documento sem validade fiscal</p>
      </footer>
    </article>
  );
}
