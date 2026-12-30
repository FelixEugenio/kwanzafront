"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { mensagemErro } from "@/services/api/http";

/** Carrega dados da API e permite recarregar. `deps` refaz o pedido quando mudam. */
export function useApi<T>(carregar: () => Promise<T>, deps: unknown[] = []) {
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState("");
  const [aCarregar, setACarregar] = useState(true);
  const fn = useRef(carregar);
  fn.current = carregar;

  const recarregar = useCallback(async () => {
    setACarregar(true);
    try {
      setDados(await fn.current());
      setErro("");
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setACarregar(false);
    }
  }, []);

  useEffect(() => {
    void recarregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { dados, erro, aCarregar, recarregar };
}

export const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
export const nomeMes = (m: number) => MESES[m - 1] ?? String(m);
/** "1234.50" → número, só para mostrar (os cálculos são do servidor). */
export const valorKz = (v: string | undefined | null) => Number(v ?? 0);
