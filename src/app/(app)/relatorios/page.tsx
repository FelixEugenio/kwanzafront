"use client";

import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { useStore } from "@/store/StoreProvider";
import { useToast } from "@/components/ui/Toast";
import { Aviso, Botao, Campo, CabecalhoPagina, Cartao, CartaoCabecalho, Entrada, EstadoVazio, Seleccao } from "@/components/ui";
import { RELATORIOS, type Agrupamento } from "@/components/relatorios/construtores";
import { GraficoBarras } from "@/components/relatorios/GraficoBarras";
import { TabelaRelatorio, valorCsv } from "@/components/relatorios/TabelaRelatorio";
import { adicionarDias, chaveDia, dataCurta, hojeChave } from "@/lib/format";
import { paraCsv, descarregarCsv } from "@/lib/csv";
import { intervaloDoPeriodo } from "@/lib/selectors";
import { cn } from "@/lib/cn";

export default function RelatoriosPage() {
  const { db } = useStore();
  const toast = useToast();
  const inicial = intervaloDoPeriodo("mes");
  const [id, setId] = useState(RELATORIOS[0].id);
  const [de, setDe] = useState(inicial.de);
  const [ate, setAte] = useState(inicial.ate);
  const [agrupamento, setAgrupamento] = useState<Agrupamento>("dia");

  const def = RELATORIOS.find((r) => r.id === id) ?? RELATORIOS[0];
  const intervalo = useMemo(() => intervaloDoPeriodo("intervalo", de, ate), [de, ate]);
  const rel = useMemo(() => def.construir(db, intervalo, { agrupamento }), [def, db, intervalo, agrupamento]);

  const aplicarPredefinicao = (p: "hoje" | "semana" | "mes" | "30") => {
    const i = p === "30" ? { de: chaveDia(adicionarDias(new Date(), -29)), ate: hojeChave() } : intervaloDoPeriodo(p);
    setDe(i.de);
    setAte(i.ate);
  };

  const exportar = () => {
    const cabecalho = rel.colunas.map((c) => c.nome);
    const linhas = rel.linhas.map((l) => l.map((v, k) => valorCsv(v, rel.colunas[k].tipo)));
    if (rel.totais) linhas.push(rel.totais.map((v, k) => valorCsv(v, rel.colunas[k].tipo)));
    const sufixo = def.usaDatas ? `${intervalo.de}_${intervalo.ate}` : hojeChave();
    descarregarCsv(`relatorio-${def.id}-${sufixo}.csv`, paraCsv(cabecalho, linhas));
    toast.sucesso("Relatório exportado em CSV.");
  };

  return (
    <div>
      <CabecalhoPagina
        titulo="Relatórios"
        descricao="Consulte, filtre por datas e exporte os dados do mini-mercado."
        acoes={
          <Botao onClick={exportar} disabled={rel.linhas.length === 0} title={rel.linhas.length === 0 ? "Não há dados para exportar" : undefined}>
            <Download className="h-4 w-4" aria-hidden /> Exportar CSV
          </Botao>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
        {/* Escolha do relatório */}
        <div>
          <div className="lg:hidden">
            <Campo rotulo="Relatório">{(p) => <Seleccao value={id} onChange={(e) => setId(e.target.value)} {...p}>{RELATORIOS.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}</Seleccao>}</Campo>
          </div>
          <nav aria-label="Relatórios disponíveis" className="hidden space-y-0.5 rounded-xl2 border border-slate-200 bg-white p-2 shadow-card lg:block">
            {RELATORIOS.map((r) => (
              <button
                key={r.id}
                onClick={() => setId(r.id)}
                aria-current={r.id === id ? "true" : undefined}
                className={cn("w-full rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors", r.id === id ? "bg-brand-50 text-brand-800" : "text-slate-700 hover:bg-slate-50")}
              >
                {r.nome}
              </button>
            ))}
          </nav>
        </div>

        <div className="min-w-0 space-y-5">
          <Cartao>
            <div className="flex flex-wrap items-end gap-3 p-4">
              {def.usaDatas ? (
                <>
                  <Campo rotulo="De">{(p) => <Entrada type="date" value={de} max={ate} onChange={(e) => setDe(e.target.value)} {...p} />}</Campo>
                  <Campo rotulo="Até">{(p) => <Entrada type="date" value={ate} min={de} onChange={(e) => setAte(e.target.value)} {...p} />}</Campo>
                  <div className="flex flex-wrap gap-1.5">
                    <Botao variante="secundario" tamanho="sm" onClick={() => aplicarPredefinicao("hoje")}>Hoje</Botao>
                    <Botao variante="secundario" tamanho="sm" onClick={() => aplicarPredefinicao("semana")}>Esta semana</Botao>
                    <Botao variante="secundario" tamanho="sm" onClick={() => aplicarPredefinicao("mes")}>Este mês</Botao>
                    <Botao variante="secundario" tamanho="sm" onClick={() => aplicarPredefinicao("30")}>Últimos 30 dias</Botao>
                  </div>
                  {def.usaAgrupamento && (
                    <Campo rotulo="Agrupar por">
                      {(p) => (
                        <Seleccao value={agrupamento} onChange={(e) => setAgrupamento(e.target.value as Agrupamento)} {...p}>
                          <option value="dia">Dia</option>
                          <option value="semana">Semana</option>
                          <option value="mes">Mês</option>
                        </Seleccao>
                      )}
                    </Campo>
                  )}
                </>
              ) : (
                <p className="text-sm text-slate-600">Este relatório mostra a situação atual e não depende de datas.</p>
              )}
            </div>
          </Cartao>

          <Cartao>
            <CartaoCabecalho
              titulo={def.nome}
              descricao={def.usaDatas ? `${def.descricao} Período: ${dataCurta(intervalo.de)} a ${dataCurta(intervalo.ate)}.` : def.descricao}
            />
            <div className="space-y-4 p-4">
              {rel.nota && (
                <Aviso tom={rel.notaTom ?? "azul"} titulo={def.id === "margem" ? "Margem bruta estimada — não é lucro líquido" : undefined}>
                  {rel.nota}
                </Aviso>
              )}

              {rel.resumo && (
                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {rel.resumo.map((r) => (
                    <div key={r.rotulo} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <dt className="text-xs font-medium text-slate-500">{r.rotulo}</dt>
                      <dd className="mt-0.5 text-lg font-bold tabular-nums text-slate-900">{r.valor}</dd>
                    </div>
                  ))}
                </dl>
              )}

              {rel.linhas.length === 0 ? (
                <EstadoVazio titulo={rel.vazio.titulo} descricao={rel.vazio.descricao} />
              ) : (
                <>
                  {rel.grafico && rel.grafico.dados.length > 0 && rel.grafico.dados.some((d) => d.valor !== 0) && (
                    <div>
                      <h3 className="mb-2 text-sm font-semibold text-slate-800">{rel.grafico.titulo}</h3>
                      <GraficoBarras grafico={rel.grafico} />
                    </div>
                  )}
                  <div className="-mx-4 border-t border-slate-100">
                    <TabelaRelatorio key={`${def.id}-${intervalo.de}-${intervalo.ate}-${agrupamento}`} colunas={rel.colunas} linhas={rel.linhas} totais={rel.totais} />
                  </div>
                </>
              )}
            </div>
          </Cartao>
        </div>
      </div>
    </div>
  );
}
