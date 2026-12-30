// Funções puras de consulta sobre a base de dados (partilhadas por dashboard, relatórios, caixa, etc.).
import type { BaseDados, Documento, MovCaixa, Produto, SessaoCaixa } from "./types";
import { adicionarDias, arredondar, chaveDia, inicioSemana, parseData } from "./format";
import { contaComoVenda, margemDocumento } from "./calc";

export type EstadoStock = "esgotado" | "baixo" | "ok";

export function estadoStock(p: Produto): EstadoStock {
  if (p.stock <= 0) return "esgotado";
  if (p.stock <= p.stockMinimo) return "baixo";
  return "ok";
}

export const nomeCliente = (db: BaseDados, id: string | null | undefined) =>
  id ? (db.clientes.find((c) => c.id === id)?.nome ?? "Cliente removido") : "Cliente ocasional";

export const nomeUtilizador = (db: BaseDados, id: string) => db.utilizadores.find((u) => u.id === id)?.nome ?? "—";
export const nomeProduto = (db: BaseDados, id: string) => db.produtos.find((p) => p.id === id)?.nome ?? "Produto removido";
export const nomeCategoria = (db: BaseDados, id: string) => db.categorias.find((c) => c.id === id)?.nome ?? "—";
export const nomeFornecedor = (db: BaseDados, id: string) => db.fornecedores.find((f) => f.id === id)?.nome ?? "—";

export type Periodo = "hoje" | "semana" | "mes" | "intervalo";

export interface Intervalo {
  de: string; // AAAA-MM-DD (inclusivo)
  ate: string; // AAAA-MM-DD (inclusivo)
}

export function intervaloDoPeriodo(periodo: Periodo, de?: string, ate?: string, agora: Date = new Date()): Intervalo {
  const hoje = chaveDia(agora);
  if (periodo === "hoje") return { de: hoje, ate: hoje };
  if (periodo === "semana") return { de: chaveDia(inicioSemana(agora)), ate: hoje };
  if (periodo === "mes") return { de: chaveDia(new Date(agora.getFullYear(), agora.getMonth(), 1)), ate: hoje };
  const d = de || hoje;
  const a = ate || hoje;
  return d <= a ? { de: d, ate: a } : { de: a, ate: d };
}

export const dentroDoIntervalo = (iso: string, i: Intervalo) => {
  const k = chaveDia(iso);
  return k >= i.de && k <= i.ate;
};

export function vendasNoIntervalo(db: BaseDados, i: Intervalo): Documento[] {
  return db.documentos.filter((d) => contaComoVenda(d) && dentroDoIntervalo(d.data, i));
}

export function resumoVendas(docs: Documento[]) {
  const total = arredondar(docs.reduce((s, d) => s + d.total, 0));
  return { total, n: docs.length, medio: docs.length ? arredondar(total / docs.length) : 0 };
}

export function vendasPorDia(db: BaseDados, i: Intervalo): { dia: string; total: number; n: number }[] {
  const res: { dia: string; total: number; n: number }[] = [];
  let d = parseData(i.de);
  const fim = parseData(i.ate);
  while (d <= fim) {
    const k = chaveDia(d);
    const docs = db.documentos.filter((x) => contaComoVenda(x) && chaveDia(x.data) === k);
    res.push({ dia: k, total: arredondar(docs.reduce((s, x) => s + x.total, 0)), n: docs.length });
    d = adicionarDias(d, 1);
  }
  return res;
}

export interface LinhaRanking {
  produtoId: string;
  nome: string;
  qtd: number;
  valor: number;
  custo: number;
  margem: number;
  categoriaId: string;
}

export function rankingProdutos(db: BaseDados, docs: Documento[]): LinhaRanking[] {
  const mapa = new Map<string, LinhaRanking>();
  for (const d of docs) {
    for (const l of d.linhas) {
      const liquido = l.preco * l.qtd - l.desconto;
      const semImposto = liquido / (1 + l.taxaPct / 100);
      const r = mapa.get(l.produtoId) ?? {
        produtoId: l.produtoId,
        nome: l.nome,
        qtd: 0,
        valor: 0,
        custo: 0,
        margem: 0,
        categoriaId: db.produtos.find((p) => p.id === l.produtoId)?.categoriaId ?? "",
      };
      r.qtd += l.qtd;
      r.valor += liquido;
      r.custo += l.custo * l.qtd;
      r.margem += semImposto - l.custo * l.qtd;
      mapa.set(l.produtoId, r);
    }
  }
  return Array.from(mapa.values())
    .map((r) => ({ ...r, valor: arredondar(r.valor), custo: arredondar(r.custo), margem: arredondar(r.margem) }))
    .sort((a, b) => b.valor - a.valor);
}

export function vendasPorCategoria(db: BaseDados, docs: Documento[]): { categoriaId: string; nome: string; cor: string; valor: number }[] {
  const ranking = rankingProdutos(db, docs);
  return db.categorias
    .map((c) => ({
      categoriaId: c.id,
      nome: c.nome,
      cor: c.cor,
      valor: arredondar(ranking.filter((r) => r.categoriaId === c.id).reduce((s, r) => s + r.valor, 0)),
    }))
    .filter((c) => c.valor > 0)
    .sort((a, b) => b.valor - a.valor);
}

/** Margem bruta estimada (receita sem imposto − custo registado). Não é lucro líquido. */
export function margemEstimada(docs: Documento[]) {
  let receita = 0;
  let custo = 0;
  for (const d of docs) {
    const m = margemDocumento(d);
    receita += m.receita;
    custo += m.custo;
  }
  return {
    receita: arredondar(receita),
    custo: arredondar(custo),
    margem: arredondar(receita - custo),
    percentagem: receita > 0 ? arredondar(((receita - custo) / receita) * 100) : 0,
  };
}

export const sessaoAberta = (db: BaseDados): SessaoCaixa | undefined => db.sessoes.find((s) => !s.fechadaEm);

export const movimentosDaSessao = (db: BaseDados, sessaoId: string): MovCaixa[] =>
  db.movCaixa.filter((m) => m.sessaoId === sessaoId);

/** Saldo de dinheiro físico na gaveta: só movimentos em "Dinheiro". Pagamentos eletrónicos nunca entram aqui. */
export function saldoGaveta(db: BaseDados, sessaoId: string): number {
  return arredondar(
    movimentosDaSessao(db, sessaoId)
      .filter((m) => m.metodo === "Dinheiro")
      .reduce((s, m) => s + m.valor, 0),
  );
}

export function totaisPorMetodo(movs: MovCaixa[]): { metodo: string; valor: number }[] {
  const mapa = new Map<string, number>();
  for (const m of movs) {
    if (m.tipo === "abertura") continue;
    mapa.set(m.metodo, (mapa.get(m.metodo) ?? 0) + m.valor);
  }
  return Array.from(mapa.entries()).map(([metodo, valor]) => ({ metodo, valor: arredondar(valor) }));
}

/** Saldo de caixa para o dashboard: dinheiro na gaveta da sessão aberta (ou 0 se a caixa estiver fechada). */
export function saldoCaixaAtual(db: BaseDados): number {
  const s = sessaoAberta(db);
  return s ? saldoGaveta(db, s.id) : 0;
}

export function valorizacaoStock(db: BaseDados): { custo: number; venda: number; unidades: number } {
  let custo = 0;
  let venda = 0;
  let unidades = 0;
  for (const p of db.produtos) {
    const q = Math.max(0, p.stock) + Math.max(0, p.stockReserva);
    custo += q * p.custo;
    venda += q * p.preco;
    unidades += q;
  }
  return { custo: arredondar(custo), venda: arredondar(venda), unidades };
}

export function documentosDoCliente(db: BaseDados, clienteId: string): Documento[] {
  return db.documentos.filter((d) => d.clienteId === clienteId).sort((a, b) => b.data.localeCompare(a.data));
}

export function totalCompradoCliente(db: BaseDados, clienteId: string): number {
  return arredondar(documentosDoCliente(db, clienteId).filter(contaComoVenda).reduce((s, d) => s + d.total, 0));
}
