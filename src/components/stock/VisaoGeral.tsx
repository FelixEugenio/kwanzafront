"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Boxes, PackageX, Wallet } from "lucide-react";
import { useStore } from "@/store/StoreProvider";
import {
  Botao,
  Cartao,
  CartaoCabecalho,
  CampoPesquisa,
  EstadoVazio,
  Indicador,
  Paginacao,
  Seleccao,
  Tabela,
  TCabecalho,
  TCorpo,
  TD,
  TH,
  TR,
  usePaginacao,
} from "@/components/ui";
import { DistintivoStock } from "@/components/produtos/DistintivoStock";
import { kz, normalizar, numero } from "@/lib/format";
import { estadoStock, nomeCategoria, valorizacaoStock } from "@/lib/selectors";

const fmt = (n: number) => numero(n, n % 1 ? 2 : 0);

export function VisaoGeral() {
  const { db } = useStore();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [soAlertas, setSoAlertas] = useState(false);

  const val = useMemo(() => valorizacaoStock(db), [db]);
  const esgotados = db.produtos.filter((p) => p.ativo && estadoStock(p) === "esgotado");
  const baixos = db.produtos.filter((p) => p.ativo && estadoStock(p) === "baixo");

  const lista = useMemo(() => {
    const t = normalizar(q.trim());
    return db.produtos
      .filter((p) => {
        if (t && !(normalizar(p.nome).includes(t) || p.codigo.toLowerCase().includes(t) || p.barras.includes(t))) return false;
        if (cat && p.categoriaId !== cat) return false;
        if (soAlertas && estadoStock(p) === "ok") return false;
        return true;
      })
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
  }, [db.produtos, q, cat, soAlertas]);
  const pag = usePaginacao(lista, 10);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador rotulo="Valorização do stock (custo)" valor={kz(val.custo, 0)} detalhe={`Loja + reserva · ${fmt(val.unidades)} unidades`} icone={<Wallet className="h-5 w-5" />} />
        <Indicador rotulo="Valor de venda potencial" valor={kz(val.venda, 0)} detalhe="Se todo o stock fosse vendido ao preço atual" icone={<Boxes className="h-5 w-5" />} tom="azul" />
        <Indicador rotulo="Stock baixo" valor={String(baixos.length)} detalhe="Produtos ativos abaixo do mínimo" icone={<AlertTriangle className="h-5 w-5" />} tom="amarelo" />
        <Indicador rotulo="Esgotados" valor={String(esgotados.length)} detalhe="Produtos ativos sem stock na loja" icone={<PackageX className="h-5 w-5" />} tom="vermelho" />
      </div>

      {(esgotados.length > 0 || baixos.length > 0) && (
        <Cartao>
          <CartaoCabecalho titulo="Alertas de stock mínimo" descricao="Produtos que precisam de reposição." />
          <ul className="grid gap-2 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {[...esgotados, ...baixos].slice(0, 9).map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-medium text-slate-900">{p.nome}</span>
                  <span className="text-xs text-slate-500">
                    {fmt(p.stock)} em loja · mínimo {fmt(p.stockMinimo)} · reserva {fmt(p.stockReserva)}
                  </span>
                </span>
                <DistintivoStock produto={p} />
              </li>
            ))}
          </ul>
          {esgotados.length + baixos.length > 9 && <p className="px-4 pb-3 text-xs text-slate-500">E mais {esgotados.length + baixos.length - 9} produto(s). Use o filtro «Só alertas» na tabela abaixo.</p>}
        </Cartao>
      )}

      <Cartao>
        <CartaoCabecalho titulo="Stock por produto" descricao="Quantidades na loja e no armazém de reserva, com valorização pelo custo." />
        <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_220px_auto]">
          <CampoPesquisa valor={q} aoMudar={setQ} placeholder="Pesquisar produto, código ou barras…" rotulo="Pesquisar stock" />
          <Seleccao value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filtrar por categoria">
            <option value="">Todas as categorias</option>
            {db.categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </Seleccao>
          <Botao variante={soAlertas ? "primario" : "secundario"} onClick={() => setSoAlertas((v) => !v)} aria-pressed={soAlertas}>
            Só alertas
          </Botao>
        </div>
        {lista.length === 0 ? (
          <EstadoVazio titulo="Nenhum produto encontrado" descricao="Altere a pesquisa ou os filtros." />
        ) : (
          <>
            <Tabela>
              <TCabecalho>
                <tr>
                  <TH>Produto</TH>
                  <TH>Categoria</TH>
                  <TH direita>Loja</TH>
                  <TH direita>Reserva</TH>
                  <TH direita>Total</TH>
                  <TH direita>Mínimo</TH>
                  <TH direita>Valor (custo)</TH>
                  <TH>Estado</TH>
                </tr>
              </TCabecalho>
              <TCorpo>
                {pag.visiveis.map((p) => (
                  <TR key={p.id}>
                    <TD>
                      <p className="font-medium text-slate-900">{p.nome}</p>
                      <p className="text-xs text-slate-500">{p.codigo}</p>
                    </TD>
                    <TD>{nomeCategoria(db, p.categoriaId)}</TD>
                    <TD direita>{fmt(p.stock)}</TD>
                    <TD direita>{fmt(p.stockReserva)}</TD>
                    <TD direita className="font-semibold">
                      {fmt(p.stock + p.stockReserva)}
                    </TD>
                    <TD direita>{fmt(p.stockMinimo)}</TD>
                    <TD direita>{kz((Math.max(0, p.stock) + Math.max(0, p.stockReserva)) * p.custo)}</TD>
                    <TD>
                      <DistintivoStock produto={p} />
                    </TD>
                  </TR>
                ))}
              </TCorpo>
            </Tabela>
            <Paginacao {...pag} />
          </>
        )}
      </Cartao>
    </div>
  );
}
