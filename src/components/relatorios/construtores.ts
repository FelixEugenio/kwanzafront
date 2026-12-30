// Construtores dos relatórios: funções puras que transformam a base de dados em tabelas/gráficos.
import type { BaseDados, TipoMovCaixa } from "@/lib/types";
import { arredondar, chaveDia, dataCurta, inicioSemana, kz, numero, parseData } from "@/lib/format";
import { metodoDocumento, NOMES_TIPO_DOCUMENTO } from "@/lib/calc";
import {
  dentroDoIntervalo,
  estadoStock,
  margemEstimada,
  nomeCategoria,
  nomeCliente,
  nomeFornecedor,
  nomeUtilizador,
  rankingProdutos,
  resumoVendas,
  vendasNoIntervalo,
  vendasPorCategoria,
  vendasPorDia,
  type Intervalo,
} from "@/lib/selectors";

export type TipoColuna = "texto" | "kz" | "numero" | "pct" | "data" | "datahora";
export type Valor = string | number | null;
export type Agrupamento = "dia" | "semana" | "mes";

export interface Coluna {
  nome: string;
  tipo: TipoColuna;
}

export interface Relatorio {
  colunas: Coluna[];
  linhas: Valor[][];
  totais?: Valor[];
  resumo?: { rotulo: string; valor: string }[];
  grafico?: {
    titulo: string;
    formato: "kz" | "numero";
    horizontal: boolean;
    dados: { nome: string; valor: number; cor?: string }[];
  };
  nota?: string;
  notaTom?: "azul" | "amarelo";
  vazio: { titulo: string; descricao: string };
}

export interface Opcoes {
  agrupamento: Agrupamento;
}

export interface DefRelatorio {
  id: string;
  nome: string;
  descricao: string;
  usaDatas: boolean;
  usaAgrupamento?: boolean;
  construir(db: BaseDados, i: Intervalo, o: Opcoes): Relatorio;
}

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

const pct = (parte: number, total: number) => (total > 0 ? arredondar((parte / total) * 100) : 0);
const soma = (v: number[]) => arredondar(v.reduce((s, x) => s + x, 0));

const ROTULO_TIPO_CAIXA: Record<TipoMovCaixa, string> = {
  abertura: "Abertura de caixa",
  venda: "Venda",
  recebimento: "Recebimento",
  despesa: "Despesa",
  entrada: "Entrada manual",
  saida: "Saída manual",
  devolucao: "Devolução",
};

/* ------------------------------ Vendas diárias, semanais e mensais ------------------------------ */
function vendasAgrupadas(db: BaseDados, i: Intervalo, o: Opcoes): Relatorio {
  const mapa = new Map<string, { rotulo: string; curto: string; total: number; n: number }>();
  for (const d of vendasPorDia(db, i)) {
    let chave: string;
    let rotulo: string;
    let curto: string;
    if (o.agrupamento === "dia") {
      chave = d.dia;
      rotulo = dataCurta(d.dia);
      curto = `${d.dia.slice(8, 10)}/${d.dia.slice(5, 7)}`;
    } else if (o.agrupamento === "semana") {
      chave = chaveDia(inicioSemana(parseData(d.dia)));
      rotulo = `Semana de ${dataCurta(chave)}`;
      curto = `${chave.slice(8, 10)}/${chave.slice(5, 7)}`;
    } else {
      chave = d.dia.slice(0, 7);
      rotulo = `${MESES[Number(chave.slice(5, 7)) - 1]} de ${chave.slice(0, 4)}`;
      curto = `${MESES[Number(chave.slice(5, 7)) - 1].slice(0, 3)}/${chave.slice(2, 4)}`;
    }
    const r = mapa.get(chave) ?? { rotulo, curto, total: 0, n: 0 };
    r.total += d.total;
    r.n += d.n;
    mapa.set(chave, r);
  }
  const grupos = Array.from(mapa.values());
  const total = soma(grupos.map((g) => g.total));
  const n = grupos.reduce((s, g) => s + g.n, 0);
  return {
    colunas: [
      { nome: o.agrupamento === "dia" ? "Dia" : o.agrupamento === "semana" ? "Semana" : "Mês", tipo: "texto" },
      { nome: "Nº de vendas", tipo: "numero" },
      { nome: "Total vendido (Kz)", tipo: "kz" },
      { nome: "Valor médio (Kz)", tipo: "kz" },
    ],
    linhas: grupos.map((g) => [g.rotulo, g.n, arredondar(g.total), g.n ? arredondar(g.total / g.n) : 0]),
    totais: ["Total", n, total, n ? arredondar(total / n) : 0],
    resumo: [
      { rotulo: "Total vendido", valor: kz(total) },
      { rotulo: "Nº de vendas", valor: String(n) },
      { rotulo: "Valor médio por venda", valor: kz(n ? total / n : 0) },
    ],
    grafico: { titulo: "Vendas por período", formato: "kz", horizontal: false, dados: grupos.map((g) => ({ nome: g.curto, valor: arredondar(g.total) })) },
    vazio: { titulo: "Sem vendas neste período", descricao: "Altere as datas ou registe vendas no Ponto de Venda." },
  };
}

/* ------------------------------ Vendas por período (por método de pagamento) ------------------------------ */
function vendasPeriodo(db: BaseDados, i: Intervalo): Relatorio {
  const docs = vendasNoIntervalo(db, i);
  const r = resumoVendas(docs);
  const mapa = new Map<string, { n: number; valor: number }>();
  let aPrazo = 0;
  let nPrazo = 0;
  for (const d of docs) {
    if (d.pagamentos.length === 0) {
      aPrazo += d.total;
      nPrazo++;
      continue;
    }
    for (const p of d.pagamentos) {
      const x = mapa.get(p.metodo) ?? { n: 0, valor: 0 };
      x.n++;
      x.valor += p.valor;
      mapa.set(p.metodo, x);
    }
  }
  const linhas: Valor[][] = Array.from(mapa.entries())
    .sort((a, b) => b[1].valor - a[1].valor)
    .map(([metodo, x]) => [metodo, x.n, arredondar(x.valor), pct(x.valor, r.total)]);
  if (aPrazo > 0) linhas.push(["A prazo (por receber)", nPrazo, arredondar(aPrazo), pct(aPrazo, r.total)]);
  return {
    colunas: [
      { nome: "Método de pagamento", tipo: "texto" },
      { nome: "Nº de pagamentos", tipo: "numero" },
      { nome: "Valor (Kz)", tipo: "kz" },
      { nome: "% do total", tipo: "pct" },
    ],
    linhas,
    totais: ["Total", docs.length, r.total, r.total > 0 ? 100 : 0],
    resumo: [
      { rotulo: "Total de vendas", valor: kz(r.total) },
      { rotulo: "Documentos de venda", valor: String(r.n) },
      { rotulo: "Valor médio por venda", valor: kz(r.medio) },
      { rotulo: "Descontos concedidos", valor: kz(soma(docs.map((d) => d.desconto))) },
      { rotulo: "Imposto incluído nos totais", valor: kz(soma(docs.map((d) => d.imposto))) },
    ],
    grafico: { titulo: "Vendas por método de pagamento", formato: "kz", horizontal: true, dados: linhas.map((l) => ({ nome: String(l[0]), valor: Number(l[2]) })) },
    vazio: { titulo: "Sem vendas neste período", descricao: "Altere o intervalo de datas para consultar outro período." },
  };
}

/* ------------------------------ Vendas por produto ------------------------------ */
function vendasProduto(db: BaseDados, i: Intervalo): Relatorio {
  const rank = rankingProdutos(db, vendasNoIntervalo(db, i));
  return {
    colunas: [
      { nome: "Produto", tipo: "texto" },
      { nome: "Categoria", tipo: "texto" },
      { nome: "Quantidade vendida", tipo: "numero" },
      { nome: "Valor vendido (Kz)", tipo: "kz" },
    ],
    linhas: rank.map((r) => [r.nome, nomeCategoria(db, r.categoriaId), r.qtd, r.valor]),
    totais: ["Total", null, rank.reduce((s, r) => s + r.qtd, 0), soma(rank.map((r) => r.valor))],
    grafico: { titulo: "Dez produtos com maior valor vendido", formato: "kz", horizontal: true, dados: rank.slice(0, 10).map((r) => ({ nome: r.nome, valor: r.valor })) },
    vazio: { titulo: "Sem vendas de produtos neste período", descricao: "Altere as datas ou registe vendas no Ponto de Venda." },
  };
}

/* ------------------------------ Vendas por categoria ------------------------------ */
function vendasCategoria(db: BaseDados, i: Intervalo): Relatorio {
  const cats = vendasPorCategoria(db, vendasNoIntervalo(db, i));
  const total = soma(cats.map((c) => c.valor));
  return {
    colunas: [
      { nome: "Categoria", tipo: "texto" },
      { nome: "Valor vendido (Kz)", tipo: "kz" },
      { nome: "% do total", tipo: "pct" },
    ],
    linhas: cats.map((c) => [c.nome, c.valor, pct(c.valor, total)]),
    totais: ["Total", total, total > 0 ? 100 : 0],
    grafico: { titulo: "Vendas por categoria", formato: "kz", horizontal: true, dados: cats.map((c) => ({ nome: c.nome, valor: c.valor, cor: c.cor })) },
    vazio: { titulo: "Sem vendas por categoria", descricao: "Altere as datas ou registe vendas no Ponto de Venda." },
  };
}

/* ------------------------------ Produtos mais vendidos ------------------------------ */
function maisVendidos(db: BaseDados, i: Intervalo): Relatorio {
  const rank = rankingProdutos(db, vendasNoIntervalo(db, i)).sort((a, b) => b.qtd - a.qtd || b.valor - a.valor);
  return {
    colunas: [
      { nome: "Posição", tipo: "numero" },
      { nome: "Produto", tipo: "texto" },
      { nome: "Quantidade vendida", tipo: "numero" },
      { nome: "Valor vendido (Kz)", tipo: "kz" },
    ],
    linhas: rank.map((r, k) => [k + 1, r.nome, r.qtd, r.valor]),
    grafico: { titulo: "Dez produtos mais vendidos (quantidade)", formato: "numero", horizontal: true, dados: rank.slice(0, 10).map((r) => ({ nome: r.nome, valor: r.qtd })) },
    vazio: { titulo: "Ainda não há produtos vendidos", descricao: "Altere as datas ou registe vendas no Ponto de Venda." },
  };
}

/* ------------------------------ Stock baixo / esgotados ------------------------------ */
function listaStock(db: BaseDados, estado: "baixo" | "esgotado"): Relatorio {
  const prods = db.produtos
    .filter((p) => p.ativo && estadoStock(p) === estado)
    .sort((a, b) => a.stock - b.stock || a.nome.localeCompare(b.nome));
  return {
    colunas: [
      { nome: "Produto", tipo: "texto" },
      { nome: "Código", tipo: "texto" },
      { nome: "Categoria", tipo: "texto" },
      { nome: "Stock em loja", tipo: "numero" },
      { nome: "Stock em reserva", tipo: "numero" },
      { nome: "Stock mínimo", tipo: "numero" },
      { nome: "Fornecedor principal", tipo: "texto" },
    ],
    linhas: prods.map((p) => [p.nome, p.codigo, nomeCategoria(db, p.categoriaId), p.stock, p.stockReserva, p.stockMinimo, nomeFornecedor(db, p.fornecedorId)]),
    resumo: [{ rotulo: estado === "baixo" ? "Produtos com stock baixo" : "Produtos esgotados", valor: String(prods.length) }],
    nota: "Mostra a situação atual do stock em loja (produtos ativos). Não depende do intervalo de datas.",
    notaTom: "azul",
    vazio:
      estado === "baixo"
        ? { titulo: "Nenhum produto com stock baixo", descricao: "Todos os produtos ativos estão acima do stock mínimo." }
        : { titulo: "Nenhum produto esgotado", descricao: "Todos os produtos ativos têm stock em loja." },
  };
}

/* ------------------------------ Margem bruta estimada ------------------------------ */
function margem(db: BaseDados, i: Intervalo): Relatorio {
  const docs = vendasNoIntervalo(db, i);
  const m = margemEstimada(docs);
  const rank = rankingProdutos(db, docs).sort((a, b) => b.margem - a.margem);
  return {
    colunas: [
      { nome: "Produto", tipo: "texto" },
      { nome: "Quantidade vendida", tipo: "numero" },
      { nome: "Vendas com imposto (Kz)", tipo: "kz" },
      { nome: "Custo registado (Kz)", tipo: "kz" },
      { nome: "Margem bruta estimada (Kz)", tipo: "kz" },
      { nome: "Margem estimada (%)", tipo: "pct" },
    ],
    linhas: rank.map((r) => [r.nome, r.qtd, r.valor, r.custo, r.margem, pct(r.margem, r.margem + r.custo)]),
    totais: ["Total", rank.reduce((s, r) => s + r.qtd, 0), soma(rank.map((r) => r.valor)), soma(rank.map((r) => r.custo)), soma(rank.map((r) => r.margem)), m.percentagem],
    resumo: [
      { rotulo: "Receita sem imposto (estimativa)", valor: kz(m.receita) },
      { rotulo: "Custo registado dos produtos", valor: kz(m.custo) },
      { rotulo: "Margem bruta estimada", valor: kz(m.margem) },
      { rotulo: "Margem bruta estimada (%)", valor: `${numero(m.percentagem, 1)} %` },
    ],
    grafico: { titulo: "Dez produtos com maior margem bruta estimada", formato: "kz", horizontal: true, dados: rank.slice(0, 10).map((r) => ({ nome: r.nome, valor: r.margem })) },
    nota: "Estimativa: calculada com o preço de venda (sem imposto, após descontos) menos o custo atualmente registado de cada produto. Não é lucro líquido: não deduz despesas, salários, rendas nem impostos sobre o rendimento.",
    notaTom: "amarelo",
    vazio: { titulo: "Sem vendas para calcular a margem", descricao: "Altere as datas ou registe vendas no Ponto de Venda." },
  };
}

/* ------------------------------ Compras por fornecedor ------------------------------ */
function comprasFornecedor(db: BaseDados, i: Intervalo): Relatorio {
  const compras = db.compras.filter((c) => c.estado !== "rascunho" && dentroDoIntervalo(c.data, i));
  const mapa = new Map<string, { n: number; total: number; recebido: number }>();
  for (const c of compras) {
    const x = mapa.get(c.fornecedorId) ?? { n: 0, total: 0, recebido: 0 };
    x.n++;
    x.total += c.total;
    if (c.estado === "recebida") x.recebido += c.total;
    mapa.set(c.fornecedorId, x);
  }
  const grupos = Array.from(mapa.entries()).sort((a, b) => b[1].total - a[1].total);
  return {
    colunas: [
      { nome: "Fornecedor", tipo: "texto" },
      { nome: "Nº de compras", tipo: "numero" },
      { nome: "Valor total (Kz)", tipo: "kz" },
      { nome: "Recebidas (Kz)", tipo: "kz" },
      { nome: "Pendentes (Kz)", tipo: "kz" },
    ],
    linhas: grupos.map(([id, x]) => [nomeFornecedor(db, id), x.n, arredondar(x.total), arredondar(x.recebido), arredondar(x.total - x.recebido)]),
    totais: [
      "Total",
      grupos.reduce((s, [, x]) => s + x.n, 0),
      soma(grupos.map(([, x]) => x.total)),
      soma(grupos.map(([, x]) => x.recebido)),
      soma(grupos.map(([, x]) => x.total - x.recebido)),
    ],
    grafico: { titulo: "Compras por fornecedor", formato: "kz", horizontal: true, dados: grupos.map(([id, x]) => ({ nome: nomeFornecedor(db, id), valor: arredondar(x.total) })) },
    nota: "Não inclui compras em rascunho.",
    notaTom: "azul",
    vazio: { titulo: "Sem compras neste período", descricao: "Registe compras no módulo Compras ou altere as datas." },
  };
}

/* ------------------------------ Despesas por categoria ------------------------------ */
function despesasCategoria(db: BaseDados, i: Intervalo): Relatorio {
  const despesas = db.despesas.filter((d) => dentroDoIntervalo(d.data, i));
  const mapa = new Map<string, { n: number; valor: number }>();
  for (const d of despesas) {
    const x = mapa.get(d.categoria) ?? { n: 0, valor: 0 };
    x.n++;
    x.valor += d.valor;
    mapa.set(d.categoria, x);
  }
  const grupos = Array.from(mapa.entries()).sort((a, b) => b[1].valor - a[1].valor);
  const total = soma(grupos.map(([, x]) => x.valor));
  return {
    colunas: [
      { nome: "Categoria", tipo: "texto" },
      { nome: "Nº de despesas", tipo: "numero" },
      { nome: "Valor (Kz)", tipo: "kz" },
      { nome: "% do total", tipo: "pct" },
    ],
    linhas: grupos.map(([cat, x]) => [cat, x.n, arredondar(x.valor), pct(x.valor, total)]),
    totais: ["Total", despesas.length, total, total > 0 ? 100 : 0],
    resumo: [{ rotulo: "Total de despesas", valor: kz(total) }],
    grafico: { titulo: "Despesas por categoria", formato: "kz", horizontal: true, dados: grupos.map(([cat, x]) => ({ nome: cat, valor: arredondar(x.valor) })) },
    vazio: { titulo: "Sem despesas neste período", descricao: "Registe despesas no módulo Despesas ou altere as datas." },
  };
}

/* ------------------------------ Movimentos de caixa ------------------------------ */
function movimentosCaixa(db: BaseDados, i: Intervalo): Relatorio {
  const movs = db.movCaixa.filter((m) => dentroDoIntervalo(m.data, i)).sort((a, b) => a.data.localeCompare(b.data));
  const dinheiro = soma(movs.filter((m) => m.metodo === "Dinheiro").map((m) => m.valor));
  const eletronico = soma(movs.filter((m) => m.metodo !== "Dinheiro").map((m) => m.valor));
  return {
    colunas: [
      { nome: "Data e hora", tipo: "datahora" },
      { nome: "Tipo", tipo: "texto" },
      { nome: "Método", tipo: "texto" },
      { nome: "Descrição", tipo: "texto" },
      { nome: "Utilizador", tipo: "texto" },
      { nome: "Valor (Kz)", tipo: "kz" },
    ],
    linhas: movs.map((m) => [m.data, ROTULO_TIPO_CAIXA[m.tipo], m.metodo, m.descricao, nomeUtilizador(db, m.utilizadorId), m.valor]),
    resumo: [
      { rotulo: "Dinheiro físico (inclui fundo de caixa)", valor: kz(dinheiro) },
      { rotulo: "Pagamentos eletrónicos e transferências", valor: kz(eletronico) },
      { rotulo: "Nº de movimentos", valor: String(movs.length) },
    ],
    nota: "Os pagamentos eletrónicos (Multicaixa, Multicaixa Express, transferências) são mostrados à parte e nunca são somados ao dinheiro físico da gaveta.",
    notaTom: "azul",
    vazio: { titulo: "Sem movimentos de caixa neste período", descricao: "Abra a caixa e registe vendas ou movimentos, ou altere as datas." },
  };
}

/* ------------------------------ Resumo de fecho de caixa ------------------------------ */
function fechosCaixa(db: BaseDados, i: Intervalo): Relatorio {
  const sessoes = db.sessoes.filter((s) => s.fechadaEm && dentroDoIntervalo(s.abertaEm, i)).sort((a, b) => a.abertaEm.localeCompare(b.abertaEm));
  const difs = sessoes.map((s) => s.diferenca ?? 0);
  return {
    colunas: [
      { nome: "Abertura", tipo: "datahora" },
      { nome: "Fecho", tipo: "datahora" },
      { nome: "Operador", tipo: "texto" },
      { nome: "Fundo inicial (Kz)", tipo: "kz" },
      { nome: "Esperado (Kz)", tipo: "kz" },
      { nome: "Contado (Kz)", tipo: "kz" },
      { nome: "Diferença (Kz)", tipo: "kz" },
      { nome: "Observações", tipo: "texto" },
    ],
    linhas: sessoes.map((s) => [s.abertaEm, s.fechadaEm ?? null, nomeUtilizador(db, s.utilizadorId), s.fundoInicial, s.esperado ?? 0, s.contado ?? 0, s.diferenca ?? 0, s.obsFecho ?? ""]),
    totais: ["Total", null, null, soma(sessoes.map((s) => s.fundoInicial)), soma(sessoes.map((s) => s.esperado ?? 0)), soma(sessoes.map((s) => s.contado ?? 0)), soma(difs), null],
    resumo: [
      { rotulo: "Fechos de caixa", valor: String(sessoes.length) },
      { rotulo: "Soma das diferenças", valor: kz(soma(difs)) },
      { rotulo: "Fechos com diferença", valor: String(difs.filter((d) => d !== 0).length) },
    ],
    nota: "Valores relativos apenas a dinheiro físico. Sessões de caixa ainda abertas não aparecem neste resumo.",
    notaTom: "azul",
    vazio: { titulo: "Sem fechos de caixa neste período", descricao: "Feche a caixa no módulo Caixa e Movimentos ou altere as datas." },
  };
}

/* ------------------------------ Histórico de documentos ------------------------------ */
function historicoDocumentos(db: BaseDados, i: Intervalo): Relatorio {
  const docs = db.documentos.filter((d) => dentroDoIntervalo(d.data, i)).sort((a, b) => b.data.localeCompare(a.data));
  return {
    colunas: [
      { nome: "Número", tipo: "texto" },
      { nome: "Tipo", tipo: "texto" },
      { nome: "Data e hora", tipo: "datahora" },
      { nome: "Cliente", tipo: "texto" },
      { nome: "Método de pagamento", tipo: "texto" },
      { nome: "Estado", tipo: "texto" },
      { nome: "Utilizador", tipo: "texto" },
      { nome: "Total (Kz)", tipo: "kz" },
    ],
    linhas: docs.map((d) => [d.numero, NOMES_TIPO_DOCUMENTO[d.tipo], d.data, nomeCliente(db, d.clienteId), metodoDocumento(d.pagamentos), d.estado, nomeUtilizador(db, d.utilizadorId), d.total]),
    resumo: [{ rotulo: "Documentos no período", valor: String(docs.length) }],
    nota: "Documentos sem validade fiscal. Inclui faturas, faturas-recibo, recibos e notas de crédito.",
    notaTom: "amarelo",
    vazio: { titulo: "Sem documentos neste período", descricao: "Finalize vendas no POS ou altere as datas." },
  };
}

export const RELATORIOS: DefRelatorio[] = [
  { id: "vendas-agrupadas", nome: "Vendas diárias, semanais e mensais", descricao: "Evolução das vendas agrupada por dia, semana ou mês.", usaDatas: true, usaAgrupamento: true, construir: vendasAgrupadas },
  { id: "vendas-periodo", nome: "Vendas por período", descricao: "Totais do período e repartição por método de pagamento.", usaDatas: true, construir: (db, i) => vendasPeriodo(db, i) },
  { id: "vendas-produto", nome: "Vendas por produto", descricao: "Quantidades e valores vendidos de cada produto.", usaDatas: true, construir: (db, i) => vendasProduto(db, i) },
  { id: "vendas-categoria", nome: "Vendas por categoria", descricao: "Valor vendido e peso de cada categoria.", usaDatas: true, construir: (db, i) => vendasCategoria(db, i) },
  { id: "mais-vendidos", nome: "Produtos mais vendidos", descricao: "Ranking por quantidade vendida.", usaDatas: true, construir: (db, i) => maisVendidos(db, i) },
  { id: "stock-baixo", nome: "Produtos com stock baixo", descricao: "Produtos em ou abaixo do stock mínimo.", usaDatas: false, construir: (db) => listaStock(db, "baixo") },
  { id: "esgotados", nome: "Produtos esgotados", descricao: "Produtos ativos sem stock em loja.", usaDatas: false, construir: (db) => listaStock(db, "esgotado") },
  { id: "margem", nome: "Margem bruta estimada", descricao: "Estimativa com base no custo registado. Não é lucro líquido.", usaDatas: true, construir: (db, i) => margem(db, i) },
  { id: "compras-fornecedor", nome: "Compras por fornecedor", descricao: "Valor comprado a cada fornecedor.", usaDatas: true, construir: (db, i) => comprasFornecedor(db, i) },
  { id: "despesas-categoria", nome: "Despesas por categoria", descricao: "Despesas agrupadas por categoria.", usaDatas: true, construir: (db, i) => despesasCategoria(db, i) },
  { id: "mov-caixa", nome: "Movimentos de caixa", descricao: "Entradas e saídas, com dinheiro e meios eletrónicos separados.", usaDatas: true, construir: (db, i) => movimentosCaixa(db, i) },
  { id: "fecho-caixa", nome: "Resumo de fecho de caixa", descricao: "Esperado, contado e diferenças de cada fecho.", usaDatas: true, construir: (db, i) => fechosCaixa(db, i) },
  { id: "documentos", nome: "Histórico de documentos emitidos", descricao: "Todos os documentos de venda do período.", usaDatas: true, construir: (db, i) => historicoDocumentos(db, i) },
];
