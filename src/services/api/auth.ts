import { api, guardarSessao, temSessao, type SessaoApi } from "./http";

export interface UtilizadorApi {
  id: string;
  nome: string;
  email: string;
  papel: "administrador" | "gerente" | "operador" | "stock";
  lojaId: string;
  empresaId: string;
}

export async function entrar(email: string, password: string): Promise<UtilizadorApi> {
  const r = await api<{ sessao: SessaoApi; utilizador: UtilizadorApi }>("POST", "/auth/login", { corpo: { email, password }, semAuth: true });
  guardarSessao(r.sessao);
  return r.utilizador;
}

/** Devolve o utilizador e as permissões da sessão guardada (["*"] = administrador). */
export async function perfil(): Promise<{ utilizador: UtilizadorApi; permissoes: string[] } | null> {
  if (!temSessao()) return null;
  try {
    return await api<{ utilizador: UtilizadorApi; permissoes: string[] }>("GET", "/auth/me");
  } catch {
    return null;
  }
}

export async function sair(): Promise<void> {
  try {
    if (temSessao()) await api("POST", "/auth/logout");
  } catch {
    /* mesmo que falhe, termina a sessão local */
  }
  guardarSessao(null);
}
