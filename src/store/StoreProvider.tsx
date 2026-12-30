"use client";

// Estado partilhado da aplicação. Todas as páginas leem e alteram os dados através deste store,
// por isso qualquer alteração (venda, compra, ajuste...) reflete-se em todos os módulos.
// Os dados vêm sempre do servidor (src/services/api); não há dados de exemplo nem persistência local.

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type {
  BaseDados,
  Categoria,
  Cliente,
  Compra,
  Config,
  Despesa,
  Documento,
  Fornecedor,
  LinhaCompra,
  LinhaDocumento,
  MetodoPagamento,
  MovStock,
  Pagamento,
  Papel,
  Permissao,
  Produto,
  Resultado,
  TipoMovStock,
  TipoDocumento,
  Utilizador,
  VendaSuspensa,
} from "@/lib/types";
import { modoApi } from "@/services/api/config";
import { montarBase } from "@/services/api/mapeadores";
import { useDadosApi } from "./useDadosApi";
import { useAuth } from "./AuthProvider";
import { criarAcoesApi, type Parte } from "./acoesApi";

type MaybePromise<T> = T | Promise<T>;

const ok = <T,>(dados: T): Resultado<T> => ({ ok: true, dados });
const erro = <T = undefined,>(msg: string): Resultado<T> => ({ ok: false, erro: msg });

const NIF_VALIDO = /^[0-9A-Za-z]{9,14}$/;

export interface ItemVenda {
  produtoId: string;
  qtd: number;
}

export interface EntradaVenda {
  itens: ItemVenda[];
  clienteId: string | null;
  desconto: number; // desconto total em Kz
  /** "fatura-recibo" = pago no momento; "fatura" = a prazo (exige cliente, fica pendente) */
  tipo: "fatura-recibo" | "fatura";
  pagamentos: Pagamento[];
  recebido?: number; // dinheiro entregue pelo cliente (para o troco)
  /** O desconto foi autorizado com o PIN do gerente (perfis sem a permissão «descontos.aplicar»). */
  descontoAutorizado?: boolean;
  /** Modo API: PIN digitado; é o servidor que o valida. */
  pinGerente?: string;
}

export interface EntradaMovStock {
  produtoId: string;
  tipo: Extract<TipoMovStock, "entrada" | "saida" | "perda" | "ajuste">;
  /** entrada/saída/perda: quantidade positiva. ajuste: variação assinada. */
  qtd: number;
  motivo: string;
  local: "loja" | "reserva";
}

export interface EntradaCompra {
  id?: string;
  fornecedorId: string;
  referencia: string;
  data: string;
  linhas: LinhaCompra[];
  desconto: number;
  taxaId: string;
  estado: Compra["estado"];
}

interface Acoes {
  // sessão / utilizador
  mudarUtilizador(id: string): void;
  pode(p: Permissao): boolean;

  // catálogo
  guardarProduto(p: Omit<Produto, "id"> & { id?: string }, imagem?: File | null): MaybePromise<Resultado<Produto>>;
  alternarProduto(id: string): MaybePromise<Resultado | void>;
  importarProdutos(linhas: Omit<Produto, "id">[]): MaybePromise<Resultado<{ criados: number; atualizados: number }>>;
  guardarCategoria(c: Omit<Categoria, "id"> & { id?: string }): MaybePromise<Resultado<Categoria>>;
  removerCategoria(id: string): MaybePromise<Resultado>;

  // pessoas
  guardarCliente(c: Omit<Cliente, "id" | "registadoEm"> & { id?: string }): MaybePromise<Resultado<Cliente>>;
  guardarFornecedor(f: Omit<Fornecedor, "id"> & { id?: string }): MaybePromise<Resultado<Fornecedor>>;

  // vendas
  finalizarVenda(e: EntradaVenda): MaybePromise<Resultado<Documento>>;
  suspenderVenda(v: Omit<VendaSuspensa, "id" | "data">): Resultado<VendaSuspensa>;
  recuperarVenda(id: string): Resultado<VendaSuspensa>;
  removerSuspensa(id: string): void;
  registarRecibo(faturaId: string, pagamentos: Pagamento[]): MaybePromise<Resultado<Documento>>;
  anularDocumento(id: string, motivo: string): MaybePromise<Resultado<Documento>>;

  // stock
  movimentarStock(e: EntradaMovStock): MaybePromise<Resultado<MovStock>>;
  transferirStock(produtoId: string, qtd: number, de: "loja" | "reserva", motivo: string): MaybePromise<Resultado>;
  inventarioFisico(contagens: { produtoId: string; contado: number }[], motivo: string): MaybePromise<Resultado<{ ajustados: number }>>;

  // compras
  guardarCompra(c: EntradaCompra): MaybePromise<Resultado<Compra>>;
  receberCompra(id: string): MaybePromise<Resultado<Compra>>;

  // finanças
  guardarDespesa(d: Omit<Despesa, "id"> & { id?: string }): MaybePromise<Resultado<Despesa>>;
  abrirCaixa(fundo: number): MaybePromise<Resultado>;
  fecharCaixa(contado: number, obs: string): MaybePromise<Resultado<{ esperado: number; diferenca: number }>>;
  movimentoManualCaixa(tipo: "entrada" | "saida", valor: number, descricao: string): MaybePromise<Resultado>;

  // administração
  /** Em modo API, `password` define a palavra-passe inicial (novo utilizador) ou redefine-a (edição). */
  guardarUtilizador(u: Omit<Utilizador, "id"> & { id?: string; password?: string }): MaybePromise<Resultado<Utilizador>>;
  definirPermissoes(papel: Papel, permissoes: Permissao[]): MaybePromise<Resultado>;
  guardarConfig(parcial: Partial<Config>): MaybePromise<Resultado | void>;
}

export interface Store extends Acoes {
  db: BaseDados;
  utilizador: Utilizador;
}

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore deve ser usado dentro de <StoreProvider>");
  return s;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const autenticado = auth.estado === "autenticado" && !!auth.utilizador;
  const { dados, erro: erroCarga, invalidar, ler, tentarDeNovo, limpar } = useDadosApi(auth.utilizador, autenticado);
  // Vendas suspensas: rascunhos de carrinho, só em memória.
  const [suspensas, setSuspensas] = useState<VendaSuspensa[]>([]);
  const suspRef = useRef<VendaSuspensa[]>([]);
  suspRef.current = suspensas;

  const db = useMemo<BaseDados | null>(
    () => (dados && auth.utilizador ? montarBase(dados, auth.utilizador, auth.permissoes, suspensas) : null),
    [dados, auth.utilizador, auth.permissoes, suspensas],
  );
  const ref = useRef<BaseDados | null>(null);
  ref.current = db;

  // Sem sessão: esquece a cache (nunca fica nada de outro utilizador) e as vendas suspensas.
  useEffect(() => {
    if (auth.estado === "anonimo") {
      limpar();
      setSuspensas([]);
    }
  }, [auth.estado, limpar]);

  const recarregar = invalidar;

  // Aplica a personalização da interface (tema e densidade).
  useEffect(() => {
    if (!db) return;
    document.documentElement.dataset.tema = db.config.tema;
    document.documentElement.dataset.densidade = db.config.densidade;
  }, [db?.config.tema, db?.config.densidade]); // eslint-disable-line react-hooks/exhaustive-deps

  const acoes = useMemo<Acoes>(() => {
    // Só as vendas suspensas ficam no navegador (rascunhos de carrinho, em memória); tudo o resto vai ao servidor.
    const locais = {
      mudarUtilizador() {
        /* o utilizador é sempre o da sessão */
      },
      pode(p: Permissao) {
        return ref.current ? (ref.current.permissoes[ref.current.utilizadores.find((u) => u.id === ref.current!.utilizadorAtualId)?.papel ?? "operador"]?.includes(p) ?? false) : false;
      },
      suspenderVenda(v: Omit<VendaSuspensa, "id" | "data">): Resultado<VendaSuspensa> {
        if (v.itens.length === 0) return erro("Não há itens para suspender.");
        const nova: VendaSuspensa = { ...v, id: `vs-${crypto.randomUUID()}`, data: new Date().toISOString() };
        setSuspensas((x) => [...x, nova]);
        return ok(nova);
      },
      recuperarVenda(id: string): Resultado<VendaSuspensa> {
        const v = suspRef.current.find((x) => x.id === id);
        if (!v) return erro("Venda suspensa não encontrada.");
        setSuspensas((x) => x.filter((y) => y.id !== id));
        return ok(v);
      },
      removerSuspensa(id: string): void {
        setSuspensas((x) => x.filter((y) => y.id !== id));
      },
    };
    const api = criarAcoesApi({
      produto: (id) => ler<Produto[]>("produtos")?.find((p) => p.id === id),
      produtoPorCodigo: (codigo) => ler<Produto[]>("produtos")?.find((p) => p.codigo.toLowerCase() === codigo.trim().toLowerCase()),
      compra: (id) => ler<Compra[]>("compras")?.find((c) => c.id === id),
      recarregar,
    });
    return { ...locais, ...api };
  }, [recarregar, ler]);

  const store = useMemo<Store | null>(() => {
    if (!db) return null;
    const utilizador = db.utilizadores.find((u) => u.id === db.utilizadorAtualId) ?? db.utilizadores[0];
    return {
      ...acoes,
      db,
      utilizador,
      // `pode` lê o estado atual do rascunho; aqui usamos o db renderizado para reatividade
      pode: (p: Permissao) => auth.permissoes.includes("*") || auth.permissoes.includes(p),
    };
  }, [db, acoes, auth.permissoes]);

  if (!modoApi) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-2 bg-slate-50 px-4 text-center">
        <p className="max-w-md text-sm text-red-700">A aplicação não está ligada ao servidor.</p>
        <p className="max-w-md text-xs text-slate-600">
          Defina <code>NEXT_PUBLIC_API_URL</code> no ficheiro <code>.env.local</code> (ex.: <code>http://localhost:4000/api/v1</code>) e reinicie o front-end.
        </p>
      </div>
    );
  }

  // Sem sessão: a página de login (e o portão das páginas) não precisam dos dados.
  if (auth.estado !== "autenticado") return <>{children}</>;

  if (erroCarga) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 px-4 text-center">
        <p className="max-w-md text-sm text-red-700">Não foi possível carregar os dados do servidor: {erroCarga}</p>
        <div className="flex gap-2">
          <button className="rounded-lg bg-brand-700 px-4 py-2 text-sm text-white" onClick={tentarDeNovo}>
            Tentar novamente
          </button>
          <button className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm" onClick={() => void auth.sair()}>
            Sair
          </button>
        </div>
      </div>
    );
  }

  if (!store) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-500">
        A carregar o KwanzaMarket POS…
      </div>
    );
  }

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
