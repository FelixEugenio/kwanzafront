"use client";

import { Distintivo } from "@/components/ui";
import { estadoStock } from "@/lib/selectors";
import type { Produto } from "@/lib/types";

export function DistintivoStock({ produto }: { produto: Produto }) {
  const e = estadoStock(produto);
  if (e === "esgotado") return <Distintivo tom="vermelho">Esgotado</Distintivo>;
  if (e === "baixo") return <Distintivo tom="amarelo">Stock baixo</Distintivo>;
  return <Distintivo tom="verde">Em stock</Distintivo>;
}
