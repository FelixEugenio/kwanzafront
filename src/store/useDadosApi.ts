"use client";

// Uma consulta (useQuery) por parte dos dados. A chave leva o id do utilizador, por isso trocar de sessão
// nunca mostra dados de outra pessoa. `invalidar(partes)` marca como desatualizado e recarrega só o que está em uso.

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import type { Compra, MovStock } from "@/lib/types";
import type { UtilizadorApi } from "@/services/api/auth";
import {
  carregarCaixa, carregarCategorias, carregarClientes, carregarCompras, carregarDespesas, carregarDocumentos, carregarFornecedores, carregarLoja,
  carregarMovStock, carregarProdutos, carregarTaxas, carregarUtilizadores, type DadosApi,
} from "@/services/api/mapeadores";
import { mensagemErro } from "@/services/api/http";
import type { Parte } from "./acoesApi";

const CHAVE: Record<Parte, string> = {
  produtos: "produtos", documentos: "documentos", caixa: "caixa", categorias: "categorias", clientes: "clientes", fornecedores: "fornecedores",
  despesas: "despesas", compras: "compras", stock: "movStock", utilizadores: "utilizadores", loja: "loja",
};

export function useDadosApi(u: UtilizadorApi | null, ativo: boolean) {
  const qc = useQueryClient();
  const on = ativo && !!u;
  const uid = u?.id ?? "";

  const produtos = useQuery({ queryKey: ["produtos", uid], queryFn: carregarProdutos, enabled: on });
  const documentos = useQuery({ queryKey: ["documentos", uid], queryFn: carregarDocumentos, enabled: on });
  const caixa = useQuery({ queryKey: ["caixa", uid], queryFn: carregarCaixa, enabled: on });
  const categorias = useQuery({ queryKey: ["categorias", uid], queryFn: carregarCategorias, enabled: on });
  const taxas = useQuery({ queryKey: ["taxas", uid], queryFn: carregarTaxas, enabled: on });
  const clientes = useQuery({ queryKey: ["clientes", uid], queryFn: carregarClientes, enabled: on });
  const fornecedores = useQuery({ queryKey: ["fornecedores", uid], queryFn: carregarFornecedores, enabled: on });
  const loja = useQuery({ queryKey: ["loja", uid], queryFn: carregarLoja, enabled: on });
  const despesas = useQuery({ queryKey: ["despesas", uid], queryFn: carregarDespesas, enabled: on });
  // Sem permissão para estes módulos o servidor responde 403: mostra-se lista vazia em vez de bloquear a aplicação.
  const compras = useQuery({ queryKey: ["compras", uid], queryFn: () => carregarCompras().catch(() => [] as Compra[]), enabled: on });
  const movStock = useQuery({ queryKey: ["movStock", uid], queryFn: () => carregarMovStock().catch(() => [] as MovStock[]), enabled: on });
  const utilizadores = useQuery({ queryKey: ["utilizadores", uid], queryFn: () => carregarUtilizadores(u!), enabled: on });

  const todas = [produtos, documentos, caixa, categorias, taxas, clientes, fornecedores, loja, despesas, compras, movStock, utilizadores];
  const falha = todas.find((q) => q.isError && q.data === undefined);
  const erro = falha?.error ? mensagemErro(falha.error) : null;

  const dados = useMemo<DadosApi | null>(() => {
    if (!produtos.data || !documentos.data || !caixa.data || !categorias.data || !taxas.data || !clientes.data || !fornecedores.data || loja.data === undefined || !despesas.data || !compras.data || !movStock.data || !utilizadores.data) {
      return null;
    }
    return {
      produtos: produtos.data, documentos: documentos.data, caixa: caixa.data, categorias: categorias.data, taxas: taxas.data, clientes: clientes.data,
      fornecedores: fornecedores.data, loja: loja.data, despesas: despesas.data, compras: compras.data, movStock: movStock.data, utilizadores: utilizadores.data,
    };
  }, [produtos.data, documentos.data, caixa.data, categorias.data, taxas.data, clientes.data, fornecedores.data, loja.data, despesas.data, compras.data, movStock.data, utilizadores.data]);

  /** Recarrega já (e espera) as partes indicadas. */
  const invalidar = useCallback(
    async (partes: Parte[]) => {
      await Promise.all(partes.map((p) => qc.invalidateQueries({ queryKey: [CHAVE[p]] })));
    },
    [qc],
  );

  const tentarDeNovo = useCallback(() => {
    void qc.invalidateQueries();
  }, [qc]);

  /** Lê a cache neste instante (já atualizada quando `invalidar` termina, sem esperar por um novo render). */
  const ler = useCallback(<T,>(parte: Parte): T | undefined => qc.getQueryData<T>([CHAVE[parte], uid]), [qc, uid]);

  /** Esquece tudo (ao terminar a sessão). */
  const limpar = useCallback(() => qc.clear(), [qc]);

  return { dados, erro, invalidar, ler, tentarDeNovo, limpar };
}
