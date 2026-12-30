// Valores iniciais NEUTROS (sem dados de exemplo). Tudo o que é conteúdo — produtos, clientes, documentos,
// utilizadores, empresa — vem do servidor; isto só dá forma à base antes de ela ser carregada.
import type { BaseDados, Config, Papel, Permissao } from "./types";

export const CONFIG_INICIAL: Config = {
  nomeComercial: "",
  razaoSocial: "",
  nif: "",
  endereco: "",
  municipio: "",
  provincia: "",
  telefone: "",
  email: "",
  logotipo: "",
  moeda: "AOA",
  idioma: "pt-AO",
  formatoData: "DD/MM/AAAA",
  rodapeDocumento: "",
  mostrarNifDocumento: true,
  mostrarLogotipoDocumento: true,
  formatoImpressao: "termico",
  larguraTermica: 80,
  stockNegativo: false,
  multicaixaModo: "desativado",
  multicaixaEntidade: "",
  tema: "floresta",
  densidade: "confortavel",
  pinGerente: "",
};

const SEM_PERMISSOES = (): Record<Papel, Permissao[]> => ({ administrador: [], gerente: [], operador: [], stock: [] });

export function baseVazia(): BaseDados {
  return {
    versao: 1,
    config: { ...CONFIG_INICIAL },
    utilizadores: [],
    permissoes: SEM_PERMISSOES(),
    categorias: [],
    taxas: [],
    fornecedores: [],
    produtos: [],
    clientes: [],
    documentos: [],
    movStock: [],
    compras: [],
    despesas: [],
    movCaixa: [],
    sessoes: [],
    suspensas: [],
    contadores: { fatura: 0, "fatura-recibo": 0, recibo: 0, "nota-credito": 0, compra: 0, seq: 0 },
    utilizadorAtualId: "",
  };
}
