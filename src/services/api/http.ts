// Cliente HTTP do backend: Bearer token, renovação automática (uma só em curso) e erros tipados.

import { API_URL } from "./config";

const CHAVE = "kwanzamarket-pos:sessao:v1";

export interface SessaoApi {
  accessToken: string;
  refreshToken: string;
  expiraEm: string;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly codigo: string,
    mensagem: string,
    public readonly detalhes?: unknown,
    public readonly correlationId?: string,
  ) {
    super(mensagem);
    this.name = "ApiError";
  }
}

let sessao: SessaoApi | null = null;
let lida = false;

function ler(): SessaoApi | null {
  if (!lida && typeof window !== "undefined") {
    lida = true;
    try {
      const t = window.localStorage.getItem(CHAVE);
      sessao = t ? (JSON.parse(t) as SessaoApi) : null;
    } catch {
      sessao = null;
    }
  }
  return sessao;
}

export function guardarSessao(s: SessaoApi | null): void {
  sessao = s;
  lida = true;
  try {
    if (s) window.localStorage.setItem(CHAVE, JSON.stringify(s));
    else window.localStorage.removeItem(CHAVE);
  } catch {
    /* sem armazenamento: a sessão vive só em memória */
  }
}

export function temSessao(): boolean {
  return !!ler();
}

export const EVENTO_SESSAO_EXPIRADA = "kwanzamarket:sessao-expirada";

let renovacao: Promise<boolean> | null = null;

/** Renova o par de tokens. Serializada: o refresh token roda a cada uso, por isso nunca se faz dois em paralelo. */
function renovar(): Promise<boolean> {
  if (renovacao) return renovacao;
  renovacao = (async () => {
    const atual = ler();
    if (!atual) return false;
    try {
      const r = await fetch(`${API_URL}/auth/refresh`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refreshToken: atual.refreshToken }) });
      if (!r.ok) return false;
      const j = (await r.json()) as { sessao: SessaoApi };
      guardarSessao(j.sessao);
      return true;
    } catch {
      return false;
    } finally {
      // libertado no próximo ciclo para que pedidos em espera reutilizem o resultado
      setTimeout(() => {
        renovacao = null;
      }, 0);
    }
  })();
  return renovacao;
}

type Query = Record<string, string | number | boolean | undefined | null>;

export interface Opcoes {
  corpo?: unknown;
  form?: FormData;
  query?: Query;
  semAuth?: boolean;
}

function mensagemDe(status: number, corpo: unknown): { codigo: string; mensagem: string; detalhes?: unknown; correlationId?: string } {
  const e = (corpo as { erro?: { codigo?: string; mensagem?: string; detalhes?: unknown; correlationId?: string } } | null)?.erro;
  if (!e) return { codigo: `HTTP_${status}`, mensagem: status >= 500 ? "O servidor teve um problema. Tente novamente." : `Pedido falhou (${status}).` };
  let mensagem = e.mensagem ?? "Pedido falhou.";
  if (Array.isArray(e.detalhes) && e.detalhes.length > 0) {
    const d = e.detalhes[0] as { campo?: string; mensagem?: string; message?: string } | string;
    const texto = typeof d === "string" ? d : (d.mensagem ?? d.message ?? "");
    if (texto) mensagem = `${mensagem} ${typeof d === "object" && d.campo ? `(${d.campo}: ${texto})` : `(${texto})`}`;
  }
  return { codigo: e.codigo ?? `HTTP_${status}`, mensagem, detalhes: e.detalhes, correlationId: e.correlationId };
}

async function executar(metodo: string, caminho: string, o: Opcoes, jaRenovou: boolean): Promise<Response> {
  const url = new URL(`${API_URL}${caminho}`, typeof window !== "undefined" ? window.location.origin : "http://localhost");
  for (const [k, v] of Object.entries(o.query ?? {})) if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  const cab: Record<string, string> = {};
  if (!o.semAuth) {
    const s = ler();
    if (s) cab.Authorization = `Bearer ${s.accessToken}`;
  }
  let body: BodyInit | undefined;
  if (o.form) body = o.form;
  else if (o.corpo !== undefined) {
    cab["Content-Type"] = "application/json";
    body = JSON.stringify(o.corpo);
  }
  let r: Response;
  try {
    r = await fetch(url.toString(), { method: metodo, headers: cab, body });
  } catch {
    throw new ApiError(0, "SEM_REDE", "Não foi possível contactar o servidor. Verifique a ligação e tente novamente.");
  }
  if (r.status === 401 && !o.semAuth && !jaRenovou && ler()) {
    if (await renovar()) return executar(metodo, caminho, o, true);
    guardarSessao(null);
    if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENTO_SESSAO_EXPIRADA));
  }
  return r;
}

export async function api<T>(metodo: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", caminho: string, o: Opcoes = {}): Promise<T> {
  const r = await executar(metodo, caminho, o, false);
  if (r.status === 204) return undefined as T;
  let corpo: unknown = null;
  try {
    corpo = await r.json();
  } catch {
    /* sem corpo JSON */
  }
  if (!r.ok) {
    const m = mensagemDe(r.status, corpo);
    throw new ApiError(r.status, m.codigo, m.mensagem, m.detalhes, m.correlationId);
  }
  return corpo as T;
}

export const mensagemErro = (e: unknown): string => (e instanceof ApiError ? e.message : e instanceof Error ? e.message : "Ocorreu um erro inesperado.");

/** Valores monetários e quantidades seguem como texto decimal (nunca float). */
export const dec = (n: number): string => (Math.round(n * 100) / 100).toFixed(2);
export const qtdTxt = (n: number): string => String(Math.round(n * 1000) / 1000);
