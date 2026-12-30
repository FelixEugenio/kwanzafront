"use client";

import { useEffect, useState } from "react";

/** Lê um parâmetro da URL (ex.: ?q=arroz) uma vez, ao montar a página. Não requer Suspense. */
export function useParametroUrl(nome: string): string {
  const [valor] = useState(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get(nome) ?? "";
  });
  return valor;
}

/** Atraso (debounce) simples para pesquisas. */
export function useAtraso<T>(valor: T, ms = 150): T {
  const [v, setV] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setV(valor), ms);
    return () => clearTimeout(t);
  }, [valor, ms]);
  return v;
}
