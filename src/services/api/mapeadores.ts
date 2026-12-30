// Tradução entre o contrato da API (texto decimal, UUIDs, enums em maiúsculas) e os modelos do front-end.

import type {
  BaseDados, Categoria, Cliente, Compra, Config, Despesa, Documento, EstadoDocumento, Fornecedor, MetodoPagamento, MovCaixa, MovStock, Papel, Permissao, Produto, SessaoCaixa, Taxa, TipoDocumento, TipoMovCaixa, TipoMovStock, Utilizador,
} from "@/lib/types";
import { PERMISSOES } from "@/lib/permissions";
import { baseVazia } from "@/lib/predefinicoes";
import { api } from "./http";
import type { UtilizadorApi } from "./auth";

const num = (v: string | number | null | undefined): number => (v === null || v === undefined || v === "" ? 0 : Number(v));

// ---------------------------------------------------------------- Respostas da API
interface ProdutoApi {
  id: string; codigo: string; nome: string; barras: string; categoriaId: string | null; marca: string; unidade: string; custo?: string; preco: string;
  stockLoja: string; stockReserva: string; stockMinimo: string; fornecedorId: string | null; taxaId: string; ativo: boolean; imagemUrl: string | null; versao: number;
}
interface VendaApi {
  id: string; numero: string; tipo: string; data: string; clienteId: string | null;
  linhas: { produtoId: string; nome: string; codigo: string; qtd: string; preco: string; custo: string; taxaPct: string; desconto: string }[];
  subtotal: string; desconto: string; total: string; imposto: string;
  pagamentos: { metodo: string; rotuloMetodo: string; valor: string; cobrancaId: string | null; entidade: string | null; referencia: string | null; origemGateway: string | null }[];
  recebido: string; troco: string; estado: string; utilizadorId: string; referenciaId: string | null; motivo: string | null;
}
interface SessaoApi {
  id: string; estado: string; abertaEm: string; fundoInicial: string; utilizadorId: string; fechadaEm: string | null; contado: string | null; esperado: string | null; diferenca: string | null; obsFecho: string | null;
}
interface MovimentoApi { id: string; data: string; tipo: string; metodo: string; valor: string; descricao: string; utilizadorId: string; vendaId: string | null; despesaId: string | null }

// ---------------------------------------------------------------- Conversões
export function produtoDeApi(p: ProdutoApi): Produto {
  return {
    id: p.id, nome: p.nome, codigo: p.codigo, barras: p.barras ?? "", categoriaId: p.categoriaId ?? "", marca: p.marca ?? "", unidade: p.unidade, custo: num(p.custo), preco: num(p.preco),
    stock: num(p.stockLoja), stockReserva: num(p.stockReserva), stockMinimo: num(p.stockMinimo), fornecedorId: p.fornecedorId ?? "", taxaId: p.taxaId, ativo: p.ativo,
    imagemUrl: p.imagemUrl, versao: p.versao,
  };
}

const TIPO_DOC: Record<string, TipoDocumento> = { FATURA: "fatura", FATURA_RECIBO: "fatura-recibo", RECIBO: "recibo", NOTA_CREDITO: "nota-credito" };
const ESTADO_DOC: Record<string, EstadoDocumento> = { PAGA: "Paga", PENDENTE: "Pendente", ANULADA: "Anulada" };

export function documentoDeApi(v: VendaApi): Documento {
  return {
    id: v.id, numero: v.numero, tipo: TIPO_DOC[v.tipo] ?? "fatura", data: v.data, clienteId: v.clienteId,
    linhas: v.linhas.map((l) => ({ produtoId: l.produtoId, nome: l.nome, codigo: l.codigo, qtd: num(l.qtd), preco: num(l.preco), custo: num(l.custo), taxaPct: num(l.taxaPct), desconto: num(l.desconto) })),
    subtotal: num(v.subtotal), desconto: num(v.desconto), total: num(v.total), imposto: num(v.imposto),
    pagamentos: v.pagamentos.map((p) => ({
      metodo: p.rotuloMetodo as MetodoPagamento, valor: num(p.valor), cobrancaId: p.cobrancaId ?? undefined, entidade: p.entidade ?? undefined, referencia: p.referencia ?? undefined,
      origemGateway: p.origemGateway === "real" ? "real" : p.origemGateway ? "simulado" : undefined,
    })),
    recebido: num(v.recebido), troco: num(v.troco), estado: ESTADO_DOC[v.estado] ?? "Pendente", utilizadorId: v.utilizadorId, referenciaId: v.referenciaId ?? undefined, motivo: v.motivo ?? undefined,
  };
}

export function sessaoDeApi(s: SessaoApi): SessaoCaixa {
  return {
    id: s.id, abertaEm: s.abertaEm, fundoInicial: num(s.fundoInicial), utilizadorId: s.utilizadorId, fechadaEm: s.fechadaEm ?? undefined,
    contado: s.contado === null ? undefined : num(s.contado), esperado: s.esperado === null ? undefined : num(s.esperado), diferenca: s.diferenca === null ? undefined : num(s.diferenca), obsFecho: s.obsFecho ?? undefined,
  };
}

const ROTULO_METODO: Record<string, MetodoPagamento> = {
  DINHEIRO: "Dinheiro", TRANSFERENCIA: "Transferência bancária", MULTICAIXA: "Multicaixa", MULTICAIXA_QR: "Multicaixa Express (QR)", MULTICAIXA_REFERENCIA: "Multicaixa Express (Referência)",
};

export function movimentoDeApi(m: MovimentoApi, sessaoId: string): MovCaixa {
  return {
    id: m.id, sessaoId, data: m.data, tipo: m.tipo.toLowerCase() as TipoMovCaixa, metodo: ROTULO_METODO[m.metodo] ?? "Dinheiro", valor: num(m.valor), descricao: m.descricao, utilizadorId: m.utilizadorId,
    documentoId: m.vendaId ?? undefined, despesaId: m.despesaId ?? undefined,
  };
}

// ---------------------------------------------------------------- Carregamentos
export async function carregarProdutos(): Promise<Produto[]> {
  const todos: Produto[] = [];
  for (let pagina = 1; pagina <= 50; pagina++) {
    const r = await api<{ itens: ProdutoApi[]; paginas: number }>("GET", "/products", { query: { pagina, limite: 200 } });
    todos.push(...r.itens.map(produtoDeApi));
    if (pagina >= r.paginas) break;
  }
  return todos;
}

export async function carregarDocumentos(): Promise<Documento[]> {
  const r = await api<{ itens: VendaApi[] }>("GET", "/sales", { query: { limite: 200 } });
  return r.itens.map(documentoDeApi);
}

export async function carregarCaixa(): Promise<{ sessoes: SessaoCaixa[]; movCaixa: MovCaixa[] }> {
  const atual = await api<{ sessao: SessaoApi | null }>("GET", "/cash/current");
  const sessoes: SessaoCaixa[] = [];
  const ids = new Set<string>();
  if (atual.sessao) {
    sessoes.push(sessaoDeApi(atual.sessao));
    ids.add(atual.sessao.id);
  }
  // Histórico (precisa da permissão caixa.gerir; sem ela fica só a sessão atual).
  try {
    const lista = await api<SessaoApi[]>("GET", "/cash");
    for (const s of lista.slice(0, 15)) if (!ids.has(s.id)) {
      sessoes.push(sessaoDeApi(s));
      ids.add(s.id);
    }
  } catch {
    /* sem permissão para o histórico */
  }
  const movCaixa: MovCaixa[] = [];
  await Promise.all(
    sessoes.slice(0, 6).map(async (s) => {
      try {
        const movs = await api<MovimentoApi[]>("GET", `/cash/${s.id}/movements`);
        movCaixa.push(...movs.map((m) => movimentoDeApi(m, s.id)));
      } catch {
        /* ignorar */
      }
    }),
  );
  return { sessoes, movCaixa };
}

export async function carregarCategorias(): Promise<Categoria[]> {
  return (await api<{ id: string; nome: string; cor: string }[]>("GET", "/categories")).map((c) => ({ id: c.id, nome: c.nome, cor: c.cor }));
}

export async function carregarClientes(): Promise<Cliente[]> {
  const r = await api<{ itens: (Cliente & { atualizadoEm?: string })[] }>("GET", "/customers", { query: { limite: 200 } });
  return r.itens.map(({ atualizadoEm: _a, ...c }) => c);
}

export function carregarFornecedores(): Promise<Fornecedor[]> {
  return api<Fornecedor[]>("GET", "/suppliers");
}

export async function carregarDespesas(): Promise<Despesa[]> {
  try {
    const r = await api<{ itens: { id: string; descricao: string; categoria: string; valor: string; data: string; metodo: string; obs: string; pagaPelaCaixa: boolean }[] }>("GET", "/expenses", { query: { limite: 200 } });
    return r.itens.map((d) => ({ id: d.id, descricao: d.descricao, categoria: d.categoria, valor: num(d.valor), data: d.data, metodo: ROTULO_METODO[d.metodo] ?? (d.metodo as MetodoPagamento), obs: d.obs, pagaPelaCaixa: d.pagaPelaCaixa }));
  } catch {
    return []; // sem permissão despesas.registar
  }
}

export async function carregarCompras(): Promise<Compra[]> {
  const r = await api<{ itens: { id: string; numero: string; fornecedorId: string; referencia: string; data: string; desconto: string; taxaId: string; estado: string; stockAtualizado: boolean; total: string; linhas: { produtoId: string; qtd: string; custo: string }[] }[] }>("GET", "/purchases", { query: { limite: 200 } });
  return r.itens.map((c) => ({
    id: c.id, numero: c.numero, fornecedorId: c.fornecedorId, referencia: c.referencia, data: c.data, desconto: num(c.desconto), taxaId: c.taxaId,
    estado: c.estado.toLowerCase() as Compra["estado"], stockAtualizado: c.stockAtualizado, total: num(c.total),
    linhas: c.linhas.map((l) => ({ produtoId: l.produtoId, qtd: num(l.qtd), custo: num(l.custo) })),
  }));
}

export async function carregarMovStock(): Promise<MovStock[]> {
  const r = await api<{ itens: { id: string; data: string; produtoId: string; tipo: string; local: string; quantidade: string; motivo: string; utilizadorId: string; vendaId: string | null }[] }>("GET", "/stock/movements", { query: { limite: 200 } });
  return r.itens.map((m) => ({
    id: m.id, data: m.data, produtoId: m.produtoId, tipo: m.tipo.toLowerCase() as TipoMovStock, qtd: num(m.quantidade), local: m.local === "RESERVA" ? "reserva" : "loja",
    motivo: m.motivo, utilizadorId: m.utilizadorId, documentoId: m.vendaId ?? undefined,
  }));
}

/** Utilizadores e permissões por papel (precisa de utilizadores.gerir; sem ela devolve só o utilizador da sessão). */
export async function carregarUtilizadores(eu: UtilizadorApi): Promise<{ utilizadores: Utilizador[]; permissoes: Record<Papel, Permissao[]> | null }> {
  try {
    const [lista, perms] = await Promise.all([api<{ id: string; nome: string; email: string; papel: Papel; ativo: boolean }[]>("GET", "/users"), api<Record<Papel, Permissao[]>>("GET", "/users/roles/permissions")]);
    return { utilizadores: lista.map((u) => ({ id: u.id, nome: u.nome, email: u.email, papel: u.papel, ativo: u.ativo })), permissoes: perms };
  } catch {
    return { utilizadores: [{ id: eu.id, nome: eu.nome, email: eu.email, papel: eu.papel, ativo: true }], permissoes: null };
  }
}

export async function carregarTaxas(): Promise<Taxa[]> {
  const r = await api<{ id: string; nome: string; percentagem: string; motivoIsencao: string | null }[]>("GET", "/tax-rates");
  return r.map((t) => ({ id: t.id, nome: t.nome, percentagem: num(t.percentagem), motivoIsencao: t.motivoIsencao ?? undefined }));
}

export interface LojaApi {
  empresa: { nome: string; razaoSocial: string | null; nif: string | null; endereco: string | null; municipio: string | null; provincia: string | null; telefone: string | null; email: string | null };
  loja: { stockNegativo: boolean; definicoes: unknown };
}

/** Dados da empresa/loja; `null` se o perfil não tiver acesso. */
export function carregarLoja(): Promise<LojaApi | null> {
  return api<LojaApi>("GET", "/store").catch(() => null);
}

/** Tudo o que vem do servidor (cada parte é uma consulta com cache no TanStack Query). */
export interface DadosApi {
  categorias: Categoria[];
  taxas: Taxa[];
  fornecedores: Fornecedor[];
  clientes: Cliente[];
  produtos: Produto[];
  documentos: Documento[];
  caixa: { sessoes: SessaoCaixa[]; movCaixa: MovCaixa[] };
  loja: LojaApi | null;
  despesas: Despesa[];
  compras: Compra[];
  movStock: MovStock[];
  utilizadores: { utilizadores: Utilizador[]; permissoes: Record<Papel, Permissao[]> | null };
}

/** Junta as consultas na forma `BaseDados` que as páginas já usam. Função pura. */
export function montarBase(d: DadosApi, u: UtilizadorApi, permissoes: string[], suspensas: BaseDados["suspensas"]): BaseDados {
  const vazia = baseVazia();
  const todas = PERMISSOES.map((p) => p.id);
  const doPapel: Permissao[] = permissoes.includes("*") ? todas : (permissoes.filter((p) => (todas as string[]).includes(p)) as Permissao[]);
  const loja = d.loja;
  return {
    ...vazia,
    config: {
      ...vazia.config,
      ...(loja ? {
        nomeComercial: loja.empresa.nome, razaoSocial: loja.empresa.razaoSocial ?? "", nif: loja.empresa.nif ?? "", endereco: loja.empresa.endereco ?? "", municipio: loja.empresa.municipio ?? "",
        provincia: loja.empresa.provincia ?? "", telefone: loja.empresa.telefone ?? "", email: loja.empresa.email ?? "", stockNegativo: loja.loja.stockNegativo,
        ...((loja.loja.definicoes && typeof loja.loja.definicoes === "object" ? loja.loja.definicoes : {}) as Partial<Config>),
      } : {}),
      multicaixaModo: "desativado", // a integração Multicaixa Express não existe no servidor
      pinGerente: "", // o PIN nunca sai do servidor
    },
    utilizadores: d.utilizadores.utilizadores,
    utilizadorAtualId: u.id,
    permissoes: { ...vazia.permissoes, ...(d.utilizadores.permissoes ?? {}), [u.papel as Papel]: doPapel },
    categorias: d.categorias,
    taxas: d.taxas,
    fornecedores: d.fornecedores,
    clientes: d.clientes,
    produtos: d.produtos,
    documentos: d.documentos,
    sessoes: d.caixa.sessoes,
    movCaixa: d.caixa.movCaixa,
    movStock: d.movStock,
    compras: d.compras,
    despesas: d.despesas,
    suspensas,
  };
}
