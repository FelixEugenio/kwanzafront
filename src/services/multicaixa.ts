// Camada de integração Multicaixa Express (QR e pagamento por referência).
//
// ESTADO ATUAL: apenas SIMULAÇÃO para demonstração. Nada aqui comunica com a EMIS nem com
// qualquer banco. Os códigos QR e as referências gerados são fictícios e NÃO podem ser pagos.
//
// Para a integração real é necessário (fora do âmbito desta fase):
//  1. Contrato de comerciante / acesso ao gateway de pagamentos da EMIS (ou de um agregador autorizado)
//     e respetiva documentação técnica e credenciais.
//  2. Implementar `GatewayReal` abaixo num backend (as credenciais NUNCA devem estar no browser).
//  3. Receber a confirmação de pagamento por webhook (ver src/app/api/multicaixa/webhook/route.ts)
//     e validar a assinatura indicada na documentação do fornecedor.
//  4. Testar em ambiente de homologação antes de ativar `multicaixaModo = "real"`.

import { arredondar } from "@/lib/format";

export type CanalExpress = "qr" | "referencia";
export type EstadoCobranca = "pendente" | "paga" | "expirada" | "cancelada";

export interface Cobranca {
  id: string;
  canal: CanalExpress;
  valor: number;
  descricao: string;
  entidade: string;
  referencia: string; // 9 dígitos (formato de referência Multicaixa: entidade 5 + referência 9)
  qrPayload: string; // conteúdo do QR (fictício na simulação)
  criadaEm: string;
  expiraEm: string;
  estado: EstadoCobranca;
  origem: "simulado" | "real";
}

export interface GatewayMulticaixa {
  criarCobranca(p: { canal: CanalExpress; valor: number; descricao: string; entidade: string }): Promise<Cobranca>;
  consultarEstado(id: string): Promise<EstadoCobranca>;
  cancelarCobranca(id: string): Promise<void>;
}

export class IntegracaoNaoConfigurada extends Error {
  constructor() {
    super("A integração real com o Multicaixa Express ainda não está configurada.");
  }
}

const CHAVE = "kwanzamarket-pos:cobrancas:v1";

function ler(): Record<string, Cobranca> {
  try {
    return JSON.parse(window.localStorage.getItem(CHAVE) ?? "{}") as Record<string, Cobranca>;
  } catch {
    return {};
  }
}

function escrever(c: Record<string, Cobranca>) {
  try {
    window.localStorage.setItem(CHAVE, JSON.stringify(c));
  } catch {
    // sem armazenamento: a simulação continua em memória durante o ecrã
  }
}

function digitos(n: number): string {
  let s = "";
  for (let i = 0; i < n; i++) s += Math.floor(Math.random() * 10);
  return s;
}

function formatarReferencia(ref: string): string {
  return ref.replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3");
}

export const formatarReferenciaExpress = formatarReferencia;

export class GatewaySimulado implements GatewayMulticaixa {
  async criarCobranca(p: { canal: CanalExpress; valor: number; descricao: string; entidade: string }): Promise<Cobranca> {
    await new Promise((r) => setTimeout(r, 500)); // simula a latência de rede
    const agora = new Date();
    const expira = new Date(agora.getTime() + (p.canal === "qr" ? 10 : 24 * 60) * 60000);
    const referencia = digitos(9);
    const valor = arredondar(p.valor);
    const cobranca: Cobranca = {
      id: `sim-${Date.now()}-${digitos(4)}`,
      canal: p.canal,
      valor,
      descricao: p.descricao,
      entidade: p.entidade || "00000",
      referencia,
      qrPayload: `KWANZAMARKET-SIMULADO|ENT:${p.entidade || "00000"}|REF:${referencia}|VALOR:${valor.toFixed(2)}|AOA|NAO-PAGAVEL`,
      criadaEm: agora.toISOString(),
      expiraEm: expira.toISOString(),
      estado: "pendente",
      origem: "simulado",
    };
    const todas = ler();
    todas[cobranca.id] = cobranca;
    escrever(todas);
    return cobranca;
  }

  async consultarEstado(id: string): Promise<EstadoCobranca> {
    const c = ler()[id];
    if (!c) return "cancelada";
    if (c.estado === "pendente" && new Date(c.expiraEm).getTime() < Date.now()) return "expirada";
    return c.estado;
  }

  async cancelarCobranca(id: string): Promise<void> {
    const todas = ler();
    if (todas[id] && todas[id].estado === "pendente") {
      todas[id].estado = "cancelada";
      escrever(todas);
    }
  }

  /** Apenas simulação: marca a cobrança como paga (equivale ao webhook de confirmação do gateway real). */
  async simularPagamento(id: string): Promise<void> {
    const todas = ler();
    if (todas[id] && todas[id].estado === "pendente") {
      todas[id].estado = "paga";
      escrever(todas);
    }
  }
}

/** Ponto de extensão da integração real. Implementar no backend e expor via rotas da aplicação. */
export class GatewayReal implements GatewayMulticaixa {
  async criarCobranca(): Promise<Cobranca> {
    throw new IntegracaoNaoConfigurada();
  }
  async consultarEstado(): Promise<EstadoCobranca> {
    throw new IntegracaoNaoConfigurada();
  }
  async cancelarCobranca(): Promise<void> {
    throw new IntegracaoNaoConfigurada();
  }
}

export const gatewaySimulado = new GatewaySimulado();

export function obterGateway(modo: "desativado" | "simulado" | "real"): GatewayMulticaixa | null {
  if (modo === "simulado") return gatewaySimulado;
  if (modo === "real") return new GatewayReal();
  return null;
}
