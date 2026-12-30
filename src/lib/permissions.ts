import type { Papel, Permissao } from "./types";

export const PAPEIS: { id: Papel; nome: string; descricao: string }[] = [
  { id: "administrador", nome: "Administrador", descricao: "Acesso total ao sistema." },
  { id: "gerente", nome: "Gerente", descricao: "Gere operações, relatórios e equipa de loja." },
  { id: "operador", nome: "Operador de caixa", descricao: "Realiza vendas e opera a caixa." },
  { id: "stock", nome: "Responsável de stock", descricao: "Controla produtos, compras e armazém." },
];

export const PERMISSOES: { id: Permissao; nome: string }[] = [
  { id: "produtos.editar", nome: "Criar e editar produtos" },
  { id: "precos.alterar", nome: "Alterar preços" },
  { id: "descontos.aplicar", nome: "Aplicar descontos" },
  { id: "vendas.cancelar", nome: "Cancelar vendas e emitir notas de crédito" },
  { id: "despesas.registar", nome: "Registar despesas" },
  { id: "relatorios.ver", nome: "Consultar relatórios" },
  { id: "caixa.gerir", nome: "Abrir e fechar caixa" },
  { id: "utilizadores.gerir", nome: "Gerir utilizadores" },
  { id: "configuracoes.aceder", nome: "Aceder às configurações" },
  { id: "rh.ver", nome: "Recursos Humanos: consultar (sem salários)" },
  { id: "rh.gerir", nome: "Recursos Humanos: gerir funcionários, férias, faltas e folgas" },
  { id: "rh.salarios", nome: "Recursos Humanos: ver salários e processar a folha" },
];

export const PERMISSOES_PREDEFINIDAS: Record<Papel, Permissao[]> = {
  administrador: PERMISSOES.map((p) => p.id),
  gerente: [
    "produtos.editar",
    "precos.alterar",
    "descontos.aplicar",
    "vendas.cancelar",
    "despesas.registar",
    "relatorios.ver",
    "caixa.gerir",
    "rh.ver",
  ],
  operador: ["caixa.gerir"],
  stock: ["produtos.editar", "relatorios.ver"],
};

export function nomePapel(papel: Papel): string {
  return PAPEIS.find((p) => p.id === papel)?.nome ?? papel;
}
