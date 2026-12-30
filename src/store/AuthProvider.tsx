"use client";

// Sessão do utilizador: login obrigatório (JWT do servidor).

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { modoApi } from "@/services/api/config";
import { EVENTO_SESSAO_EXPIRADA } from "@/services/api/http";
import { entrar as apiEntrar, perfil, sair as apiSair, type UtilizadorApi } from "@/services/api/auth";

type Estado = "a-carregar" | "anonimo" | "autenticado";

interface AuthCtx {
  estado: Estado;
  utilizador: UtilizadorApi | null;
  /** Permissões do servidor; ["*"] = administrador. */
  permissoes: string[];
  entrar(email: string, password: string): Promise<void>;
  sair(): Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function useAuth(): AuthCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth deve ser usado dentro de <AuthProvider>");
  return c;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>("a-carregar");
  const [utilizador, setUtilizador] = useState<UtilizadorApi | null>(null);
  const [permissoes, setPermissoes] = useState<string[]>([]);

  useEffect(() => {
    if (!modoApi) return;
    let ativo = true;
    perfil().then((p) => {
      if (!ativo) return;
      if (p) {
        setUtilizador(p.utilizador);
        setPermissoes(p.permissoes);
        setEstado("autenticado");
      } else setEstado("anonimo");
    });
    const expirou = () => {
      setUtilizador(null);
      setPermissoes([]);
      setEstado("anonimo");
    };
    window.addEventListener(EVENTO_SESSAO_EXPIRADA, expirou);
    return () => {
      ativo = false;
      window.removeEventListener(EVENTO_SESSAO_EXPIRADA, expirou);
    };
  }, []);

  const entrar = useCallback(async (email: string, password: string) => {
    await apiEntrar(email, password);
    const p = await perfil();
    if (!p) throw new Error("Não foi possível carregar o seu perfil.");
    setUtilizador(p.utilizador);
    setPermissoes(p.permissoes);
    setEstado("autenticado");
  }, []);

  const sair = useCallback(async () => {
    await apiSair();
    setUtilizador(null);
    setPermissoes([]);
    setEstado("anonimo");
  }, []);

  const valor = useMemo(() => ({ estado, utilizador, permissoes, entrar, sair }), [estado, utilizador, permissoes, entrar, sair]);
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}
