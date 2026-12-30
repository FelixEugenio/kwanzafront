"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, Banknote, Calculator, PackageX, Receipt, ShoppingCart, Wallet } from "lucide-react";
import { useStore } from "@/store/StoreProvider";
import {
  Botao,
  Campo,
  CabecalhoPagina,
  Cartao,
  CartaoCabecalho,
  Distintivo,
  Entrada,
  EstadoVazio,
  Indicador,
  Separadores,
  Tabela,
  TCabecalho,
  TCorpo,
  TD,
  TH,
  TR,
} from "@/components/ui";
import { GraficoVendas } from "@/components/dashboard/GraficoVendas";
import { GraficoCategorias } from "@/components/dashboard/GraficoCategorias";
import { adicionarDias, chaveDia, dataCurta, dataHora, diaSemanaCurto, hojeChave, kz } from "@/lib/format";
import {
  estadoStock,
  intervaloDoPeriodo,
  nomeCliente,
  rankingProdutos,
  resumoVendas,
  saldoCaixaAtual,
  sessaoAberta,
  vendasNoIntervalo,
  vendasPorCategoria,
  vendasPorDia,
  type Periodo,
} from "@/lib/selectors";

const ABAS: { id: Periodo; nome: string }[] = [
  { id: "hoje", nome: "Hoje" },
  { id: "semana", nome: "Semana" },
  { id: "mes", nome: "Mês" },
  { id: "intervalo", nome: "Intervalo de datas" },
];

export default function DashboardPage() {
  const { db } = useStore();
  const hoje = hojeChave();
  const [periodo, setPeriodo] = useState<Periodo>("hoje");
  const [de, setDe] = useState(hoje);
  const [ate, setAte] = useState(hoje);

  const intervalo = useMemo(() => intervaloDoPeriodo(periodo, de, ate), [periodo, de, ate]);
  const docs = useMemo(() => vendasNoIntervalo(db, intervalo), [db, intervalo]);
  const resumo = useMemo(() => resumoVendas(docs), [docs]);

  const descricaoPeriodo =
    periodo === "hoje" ? "hoje" : periodo === "semana" ? "esta semana" : periodo === "mes" ? "este mês" : `${dataCurta(intervalo.de)} a ${dataCurta(intervalo.ate)}`;

  const despesasHoje = useMemo(() => db.despesas.filter((d) => d.data === hoje).reduce((s, d) => s + d.valor, 0), [db.despesas, hoje]);
  const ativos = db.produtos.filter((p) => p.ativo);
  const baixos = ativos.filter((p) => estadoStock(p) === "baixo");
  const esgotados = ativos.filter((p) => estadoStock(p) === "esgotado");
  const caixaAberta = !!sessaoAberta(db);
  const saldo = saldoCaixaAtual(db);

  const dadosGrafico = useMemo(() => {
    const i = periodo === "hoje" ? { de: chaveDia(adicionarDias(new Date(), -6)), ate: hoje } : intervalo;
    return vendasPorDia(db, i).map((d) => ({
      rotulo: `${diaSemanaCurto(d.dia)} ${d.dia.slice(8, 10)}/${d.dia.slice(5, 7)}`,
      total: d.total,
      n: d.n,
    }));
  }, [db, periodo, intervalo, hoje]);

  const tituloGrafico = periodo === "hoje" ? "Vendas dos últimos 7 dias" : `Vendas por dia — ${descricaoPeriodo}`;
  const semVendasGrafico = dadosGrafico.every((d) => d.total === 0);

  const categorias = useMemo(() => vendasPorCategoria(db, docs), [db, docs]);
  const maisVendidos = useMemo(() => rankingProdutos(db, docs).slice(0, 5), [db, docs]);
  const maxVendido = maisVendidos[0]?.valor ?? 0;

  const ultimasFaturas = useMemo(
    () =>
      db.documentos
        .filter((d) => d.tipo === "fatura" || d.tipo === "fatura-recibo")
        .sort((a, b) => b.data.localeCompare(a.data))
        .slice(0, 6),
    [db.documentos],
  );

  const alertas = useMemo(
    () =>
      [...esgotados, ...baixos]
        .sort((a, b) => a.stock - b.stock || a.nome.localeCompare(b.nome))
        .slice(0, 8),
    [esgotados, baixos],
  );

  return (
    <div>
      <CabecalhoPagina
        titulo="Dashboard"
        descricao={`Resumo da atividade de ${db.config.nomeComercial}`}
        acoes={
          <Link href="/pos" className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-700 px-4 text-sm font-medium text-white shadow-sm hover:bg-brand-800">
            <ShoppingCart className="h-4 w-4" aria-hidden /> Nova venda
          </Link>
        }
      />

      <div className="mb-5 flex flex-wrap items-end gap-3">
        <Separadores itens={ABAS} ativo={periodo} aoMudar={setPeriodo} />
        {periodo === "intervalo" && (
          <div className="flex flex-wrap items-end gap-2">
            <Campo rotulo="De">{(p) => <Entrada type="date" value={de} max={ate} onChange={(e) => setDe(e.target.value)} {...p} />}</Campo>
            <Campo rotulo="Até">{(p) => <Entrada type="date" value={ate} min={de} onChange={(e) => setAte(e.target.value)} {...p} />}</Campo>
          </div>
        )}
        <p className="text-xs text-slate-500">
          Indicadores de vendas: <strong className="text-slate-700">{descricaoPeriodo}</strong>
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Indicador rotulo={periodo === "hoje" ? "Vendas de hoje" : `Vendas (${descricaoPeriodo})`} valor={kz(resumo.total)} detalhe="Faturas e faturas-recibo não anuladas" icone={<Banknote className="h-5 w-5" />} />
        <Indicador rotulo="Número de vendas" valor={String(resumo.n)} detalhe={`Documentos emitidos (${descricaoPeriodo})`} icone={<Receipt className="h-5 w-5" />} tom="azul" />
        <Indicador rotulo="Valor médio por venda" valor={kz(resumo.medio)} detalhe={resumo.n ? `Média de ${resumo.n} venda(s)` : "Sem vendas no período"} icone={<Calculator className="h-5 w-5" />} tom="cinza" />
        <Indicador
          rotulo="Produtos com stock baixo"
          valor={String(baixos.length)}
          detalhe={esgotados.length ? `${esgotados.length} esgotado(s)` : "Nenhum produto esgotado"}
          icone={<AlertTriangle className="h-5 w-5" />}
          tom={baixos.length || esgotados.length ? "vermelho" : "verde"}
        />
        <Indicador rotulo="Despesas de hoje" valor={kz(despesasHoje)} detalhe="Todas as formas de pagamento" icone={<PackageX className="h-5 w-5" />} tom="amarelo" />
        <Indicador
          rotulo="Saldo atual de caixa"
          valor={caixaAberta ? kz(saldo) : "Caixa fechada"}
          detalhe={caixaAberta ? "Dinheiro físico na gaveta (sem pagamentos eletrónicos)" : "Abra a caixa para registar vendas"}
          icone={<Wallet className="h-5 w-5" />}
          tom={caixaAberta ? "verde" : "amarelo"}
        />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Cartao className="xl:col-span-2">
          <CartaoCabecalho titulo={tituloGrafico} descricao="Total vendido por dia, em kwanzas" />
          <div className="p-4">
            {semVendasGrafico ? (
              <EstadoVazio titulo="Sem vendas neste período" descricao="Registe vendas no Ponto de Venda para ver o gráfico." acao={<Link href="/pos" className="text-sm font-medium text-brand-700 hover:underline">Ir para o POS</Link>} />
            ) : (
              <GraficoVendas dados={dadosGrafico} />
            )}
          </div>
        </Cartao>

        <Cartao>
          <CartaoCabecalho titulo="Vendas por categoria" descricao={descricaoPeriodo} />
          <div className="p-4">
            {categorias.length === 0 ? <EstadoVazio titulo="Sem vendas por categoria" descricao="Não há vendas no período selecionado." /> : <GraficoCategorias dados={categorias.map((c) => ({ nome: c.nome, cor: c.cor, valor: c.valor }))} />}
          </div>
        </Cartao>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Cartao>
          <CartaoCabecalho titulo="Produtos mais vendidos" descricao={`Por valor vendido (${descricaoPeriodo})`} />
          {maisVendidos.length === 0 ? (
            <EstadoVazio titulo="Sem produtos vendidos" descricao="Os produtos mais vendidos aparecem aqui após as primeiras vendas." />
          ) : (
            <ol className="space-y-3 p-4">
              {maisVendidos.map((p, i) => (
                <li key={p.produtoId}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate font-medium text-slate-800">
                      {i + 1}. {p.nome}
                    </span>
                    <span className="shrink-0 tabular-nums text-slate-600">{kz(p.valor, 0)}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-brand-600" style={{ width: `${maxVendido > 0 ? Math.max(4, (p.valor / maxVendido) * 100) : 0}%` }} />
                    </div>
                    <span className="w-16 shrink-0 text-right text-xs text-slate-500">{p.qtd} un.</span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Cartao>

        <Cartao className="xl:col-span-2">
          <CartaoCabecalho
            titulo="Últimas faturas emitidas"
            acao={
              <Link href="/faturacao" className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
                Ver todas <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            }
          />
          {ultimasFaturas.length === 0 ? (
            <EstadoVazio titulo="Ainda não há faturas" descricao="Finalize uma venda no POS para emitir o primeiro documento." />
          ) : (
            <Tabela>
              <TCabecalho>
                <tr>
                  <TH>Número</TH>
                  <TH>Data e hora</TH>
                  <TH>Cliente</TH>
                  <TH direita>Total</TH>
                  <TH>Estado</TH>
                </tr>
              </TCabecalho>
              <TCorpo>
                {ultimasFaturas.map((d) => (
                  <TR key={d.id}>
                    <TD>
                      <Link href={`/faturacao?q=${encodeURIComponent(d.numero)}`} className="font-medium text-brand-700 hover:underline">
                        {d.numero}
                      </Link>
                    </TD>
                    <TD className="whitespace-nowrap">{dataHora(d.data)}</TD>
                    <TD>{nomeCliente(db, d.clienteId)}</TD>
                    <TD direita>{kz(d.total)}</TD>
                    <TD>
                      <Distintivo tom={d.estado === "Paga" ? "verde" : d.estado === "Pendente" ? "amarelo" : "vermelho"}>{d.estado}</Distintivo>
                    </TD>
                  </TR>
                ))}
              </TCorpo>
            </Tabela>
          )}
        </Cartao>
      </div>

      <Cartao className="mt-5">
        <CartaoCabecalho
          titulo="Alertas de stock"
          descricao="Produtos esgotados ou próximos de esgotar"
          acao={
            <Link href="/stock">
              <Botao variante="secundario" tamanho="sm">
                Abrir Stock e Armazém
              </Botao>
            </Link>
          }
        />
        {alertas.length === 0 ? (
          <EstadoVazio titulo="Stock em ordem" descricao="Nenhum produto ativo está abaixo do stock mínimo." />
        ) : (
          <ul className="grid gap-px bg-slate-100 sm:grid-cols-2 xl:grid-cols-4">
            {alertas.map((p) => {
              const esgotado = estadoStock(p) === "esgotado";
              return (
                <li key={p.id} className="bg-white p-4">
                  <Link href={`/stock?q=${encodeURIComponent(p.codigo)}`} className="block hover:opacity-80">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 truncate text-sm font-medium text-slate-900">{p.nome}</p>
                      <Distintivo tom={esgotado ? "vermelho" : "amarelo"}>{esgotado ? "Esgotado" : "Stock baixo"}</Distintivo>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {p.codigo} · em loja: <strong className="text-slate-700">{p.stock}</strong> · mínimo: {p.stockMinimo}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Cartao>
    </div>
  );
}
