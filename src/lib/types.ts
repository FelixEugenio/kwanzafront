// Modelos de dados do KwanzaMarket POS.
// Mantidos simples e planos para facilitar o mapeamento futuro para tabelas Supabase.

export type Papel = "administrador" | "gerente" | "operador" | "stock";

export type Permissao =
  | "produtos.editar"
  | "precos.alterar"
  | "descontos.aplicar"
  | "vendas.cancelar"
  | "despesas.registar"
  | "relatorios.ver"
  | "caixa.gerir"
  | "utilizadores.gerir"
  | "configuracoes.aceder"
  | "rh.ver"
  | "rh.gerir"
  | "rh.salarios";

export type MetodoPagamento =
  | "Dinheiro"
  | "Transferência bancária"
  | "Multicaixa"
  | "Multicaixa Express (QR)"
  | "Multicaixa Express (Referência)";
export type MetodoDocumento = MetodoPagamento | "Misto";

export interface Utilizador {
  id: string;
  nome: string;
  email: string;
  papel: Papel;
  ativo: boolean;
}

export interface Categoria {
  id: string;
  nome: string;
  cor: string;
}

export interface Taxa {
  id: string;
  nome: string;
  percentagem: number;
  motivoIsencao?: string;
}

export interface Fornecedor {
  id: string;
  nome: string;
  nif: string;
  telefone: string;
  email: string;
  endereco: string;
  contacto: string;
}

export interface Produto {
  id: string;
  nome: string;
  codigo: string;
  barras: string;
  categoriaId: string;
  marca: string;
  unidade: string;
  custo: number;
  preco: number; // preço de venda com imposto incluído
  stock: number; // loja
  stockReserva: number; // armazém de reserva
  stockMinimo: number;
  fornecedorId: string;
  taxaId: string;
  ativo: boolean;
  /** Só em modo API: URL público da imagem e versão para concorrência otimista. */
  imagemUrl?: string | null;
  versao?: number;
}

export interface Cliente {
  id: string;
  nome: string;
  nif: string;
  telefone: string;
  email: string;
  endereco: string;
  obs: string;
  registadoEm: string; // ISO
}

export type TipoDocumento = "fatura" | "fatura-recibo" | "recibo" | "nota-credito";
export type EstadoDocumento = "Paga" | "Pendente" | "Anulada";

export interface LinhaDocumento {
  produtoId: string;
  nome: string;
  codigo: string;
  qtd: number;
  preco: number; // unitário com imposto
  custo: number;
  taxaPct: number;
  desconto: number; // desconto atribuído à linha (Kz)
}

export interface Pagamento {
  metodo: MetodoPagamento;
  valor: number;
  /** Preenchidos nos pagamentos Multicaixa Express (cobrança criada no gateway). */
  cobrancaId?: string;
  entidade?: string;
  referencia?: string;
  /** "simulado" enquanto não existir integração real verificada. */
  origemGateway?: "simulado" | "real";
}

export interface Documento {
  id: string;
  numero: string;
  tipo: TipoDocumento;
  data: string; // ISO
  clienteId: string | null;
  linhas: LinhaDocumento[];
  subtotal: number;
  desconto: number;
  total: number;
  imposto: number;
  pagamentos: Pagamento[];
  recebido: number;
  troco: number;
  estado: EstadoDocumento;
  utilizadorId: string;
  referenciaId?: string; // fatura original (recibo / nota de crédito)
  motivo?: string;
}

export type TipoMovStock =
  | "entrada"
  | "saida"
  | "ajuste"
  | "perda"
  | "venda"
  | "compra"
  | "transferencia"
  | "devolucao"
  | "inventario";

export interface MovStock {
  id: string;
  data: string;
  produtoId: string;
  tipo: TipoMovStock;
  qtd: number; // variação assinada no stock (transferências: quantidade transferida, "local" = destino)
  local: "loja" | "reserva";
  motivo: string;
  utilizadorId: string;
  documentoId?: string;
}

export interface LinhaCompra {
  produtoId: string;
  qtd: number;
  custo: number;
}

export type EstadoCompra = "rascunho" | "pendente" | "recebida";

export interface Compra {
  id: string;
  numero: string;
  fornecedorId: string;
  referencia: string;
  data: string; // AAAA-MM-DD
  linhas: LinhaCompra[];
  desconto: number;
  taxaId: string;
  estado: EstadoCompra;
  stockAtualizado: boolean;
  total: number;
}

export interface Despesa {
  id: string;
  descricao: string;
  categoria: string;
  valor: number;
  data: string; // AAAA-MM-DD
  metodo: MetodoPagamento;
  obs: string;
  pagaPelaCaixa: boolean;
}

export type TipoMovCaixa = "abertura" | "venda" | "recebimento" | "despesa" | "entrada" | "saida" | "devolucao";

export interface MovCaixa {
  id: string;
  sessaoId: string;
  data: string;
  tipo: TipoMovCaixa;
  metodo: MetodoPagamento;
  valor: number; // assinado: entradas positivas, saídas negativas
  descricao: string;
  utilizadorId: string;
  documentoId?: string;
  despesaId?: string;
}

export interface SessaoCaixa {
  id: string;
  abertaEm: string;
  fundoInicial: number;
  utilizadorId: string;
  fechadaEm?: string;
  contado?: number;
  esperado?: number;
  diferenca?: number;
  obsFecho?: string;
}

export interface VendaSuspensa {
  id: string;
  data: string;
  clienteId: string | null;
  itens: { produtoId: string; qtd: number }[];
  desconto: number;
}

export interface Config {
  nomeComercial: string;
  razaoSocial: string;
  nif: string;
  endereco: string;
  municipio: string;
  provincia: string;
  telefone: string;
  email: string;
  logotipo: string; // data URL
  moeda: "AOA";
  idioma: "pt-AO";
  formatoData: "DD/MM/AAAA";
  rodapeDocumento: string;
  mostrarNifDocumento: boolean;
  mostrarLogotipoDocumento: boolean;
  formatoImpressao: "A4" | "termico";
  larguraTermica: 58 | 80;
  stockNegativo: boolean;
  /** Multicaixa Express: "simulado" para demonstração; "real" só depois de implementar e verificar a integração. */
  multicaixaModo: "desativado" | "simulado" | "real";
  multicaixaEntidade: string;
  tema: "floresta" | "esmeralda" | "petroleo";
  densidade: "confortavel" | "compacta";
  pinGerente: string;
}

export interface Contadores {
  fatura: number;
  "fatura-recibo": number;
  recibo: number;
  "nota-credito": number;
  compra: number;
  seq: number;
}

export interface BaseDados {
  versao: number;
  config: Config;
  utilizadores: Utilizador[];
  permissoes: Record<Papel, Permissao[]>;
  categorias: Categoria[];
  taxas: Taxa[];
  fornecedores: Fornecedor[];
  produtos: Produto[];
  clientes: Cliente[];
  documentos: Documento[];
  movStock: MovStock[];
  compras: Compra[];
  despesas: Despesa[];
  movCaixa: MovCaixa[];
  sessoes: SessaoCaixa[];
  suspensas: VendaSuspensa[];
  contadores: Contadores;
  utilizadorAtualId: string;
}

export type Resultado<T = undefined> = { ok: true; dados: T } | { ok: false; erro: string };
