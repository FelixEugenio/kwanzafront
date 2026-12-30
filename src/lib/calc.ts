import type { Compra, Documento, LinhaCompra, LinhaDocumento, MetodoDocumento, Pagamento, Taxa } from "./types";
import { arredondar } from "./format";

/** Distribui um desconto total pelas linhas, proporcionalmente ao valor bruto. A última linha absorve o arredondamento. */
export function distribuirDesconto(brutos: number[], desconto: number): number[] {
  const soma = brutos.reduce((a, b) => a + b, 0);
  if (soma <= 0 || desconto <= 0) return brutos.map(() => 0);
  const res: number[] = [];
  let acumulado = 0;
  brutos.forEach((b, i) => {
    if (i === brutos.length - 1) {
      res.push(arredondar(desconto - acumulado));
    } else {
      const parte = arredondar((b / soma) * desconto);
      res.push(parte);
      acumulado += parte;
    }
  });
  return res;
}

export interface ResumoImposto {
  taxaPct: number;
  incidencia: number;
  imposto: number;
  total: number;
}

export function totaisLinhas(linhas: LinhaDocumento[]) {
  let subtotal = 0;
  let desconto = 0;
  let imposto = 0;
  const porTaxa = new Map<number, ResumoImposto>();
  for (const l of linhas) {
    const bruto = l.preco * l.qtd;
    const liquido = bruto - l.desconto;
    const base = liquido / (1 + l.taxaPct / 100);
    const imp = liquido - base;
    subtotal += bruto;
    desconto += l.desconto;
    imposto += imp;
    const r = porTaxa.get(l.taxaPct) ?? { taxaPct: l.taxaPct, incidencia: 0, imposto: 0, total: 0 };
    r.incidencia += base;
    r.imposto += imp;
    r.total += liquido;
    porTaxa.set(l.taxaPct, r);
  }
  const total = subtotal - desconto;
  return {
    subtotal: arredondar(subtotal),
    desconto: arredondar(desconto),
    total: arredondar(total),
    imposto: arredondar(imposto),
    incidencia: arredondar(total - imposto),
    resumoImpostos: Array.from(porTaxa.values())
      .sort((a, b) => a.taxaPct - b.taxaPct)
      .map((r) => ({
        taxaPct: r.taxaPct,
        incidencia: arredondar(r.incidencia),
        imposto: arredondar(r.imposto),
        total: arredondar(r.total),
      })),
  };
}

export function totalLinha(l: LinhaDocumento): number {
  return arredondar(l.preco * l.qtd - l.desconto);
}

export function metodoDocumento(pagamentos: Pagamento[]): MetodoDocumento | "—" {
  if (pagamentos.length === 0) return "—";
  const metodos = new Set(pagamentos.map((p) => p.metodo));
  if (metodos.size > 1) return "Misto";
  return pagamentos[0].metodo;
}

/** Margem bruta estimada = receita sem imposto (após descontos) − custo registado. NÃO é lucro líquido. */
export function margemDocumento(doc: Documento): { receita: number; custo: number; margem: number } {
  let receita = 0;
  let custo = 0;
  for (const l of doc.linhas) {
    const liquido = l.preco * l.qtd - l.desconto;
    receita += liquido / (1 + l.taxaPct / 100);
    custo += l.custo * l.qtd;
  }
  const sinal = doc.tipo === "nota-credito" ? -1 : 1;
  return { receita: sinal * arredondar(receita), custo: sinal * arredondar(custo), margem: sinal * arredondar(receita - custo) };
}

/** Documentos que contam como venda (exclui recibos e notas de crédito; exclui anulados). */
export function contaComoVenda(doc: Documento): boolean {
  return (doc.tipo === "fatura" || doc.tipo === "fatura-recibo") && doc.estado !== "Anulada";
}

export function totaisCompra(
  linhas: LinhaCompra[],
  desconto: number,
  taxaId: string,
  taxas: Taxa[],
): { subtotal: number; desconto: number; imposto: number; total: number } {
  const subtotal = arredondar(linhas.reduce((s, l) => s + l.qtd * l.custo, 0));
  const base = Math.max(0, subtotal - desconto);
  const pct = taxas.find((t) => t.id === taxaId)?.percentagem ?? 0;
  const imposto = arredondar(base * (pct / 100));
  return { subtotal, desconto, imposto, total: arredondar(base + imposto) };
}

export function recalcularCompra(c: Compra, taxas: Taxa[]): Compra {
  return { ...c, total: totaisCompra(c.linhas, c.desconto, c.taxaId, taxas).total };
}

export const NOMES_TIPO_DOCUMENTO: Record<Documento["tipo"], string> = {
  fatura: "Fatura",
  "fatura-recibo": "Fatura-recibo",
  recibo: "Recibo de pagamento",
  "nota-credito": "Nota de crédito",
};

export const PREFIXO_DOCUMENTO: Record<Documento["tipo"], string> = {
  fatura: "FT",
  "fatura-recibo": "FR",
  recibo: "RC",
  "nota-credito": "NC",
};
