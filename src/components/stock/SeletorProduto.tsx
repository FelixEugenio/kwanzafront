"use client";

import { useMemo, useState } from "react";
import { Campo, CampoPesquisa, Seleccao } from "@/components/ui";
import { normalizar, numero } from "@/lib/format";
import type { Produto } from "@/lib/types";

const fmt = (n: number) => numero(n, n % 1 ? 2 : 0);

export function SeletorProduto({
  produtos,
  valor,
  aoMudar,
  erro,
  rotulo = "Produto",
}: {
  produtos: Produto[];
  valor: string;
  aoMudar: (id: string) => void;
  erro?: string;
  rotulo?: string;
}) {
  const [filtro, setFiltro] = useState("");
  const lista = useMemo(() => {
    const t = normalizar(filtro.trim());
    const base = [...produtos].sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
    const filtrada = t ? base.filter((p) => normalizar(p.nome).includes(t) || p.codigo.toLowerCase().includes(t) || p.barras.includes(t)) : base;
    // mantém o produto selecionado visível mesmo fora do filtro
    const sel = produtos.find((p) => p.id === valor);
    return sel && !filtrada.includes(sel) ? [sel, ...filtrada] : filtrada;
  }, [produtos, filtro, valor]);

  return (
    <div className="space-y-2">
      <CampoPesquisa valor={filtro} aoMudar={setFiltro} placeholder="Filtrar por nome, código ou barras…" rotulo="Filtrar lista de produtos" />
      <Campo rotulo={rotulo} obrigatorio erro={erro}>
        {(p) => (
          <Seleccao {...p} value={valor} onChange={(e) => aoMudar(e.target.value)}>
            <option value="">Selecione um produto…</option>
            {lista.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nome} ({x.codigo}) — loja {fmt(x.stock)} · reserva {fmt(x.stockReserva)}
              </option>
            ))}
          </Seleccao>
        )}
      </Campo>
      {filtro && lista.length === 0 && <p className="text-xs text-slate-500">Nenhum produto corresponde ao filtro.</p>}
    </div>
  );
}
