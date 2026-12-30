"use client";

import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { useStore } from "@/store/StoreProvider";
import {
  Botao,
  Cartao,
  CartaoCabecalho,
  Campo,
  Distintivo,
  Entrada,
  EstadoVazio,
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
import { ROTULO_TIPO_MOV } from "@/components/produtos/ProdutoDetalhe";
import { descarregarCsv, paraCsv } from "@/lib/csv";
import { chaveDia, dataHora, hojeChave, numero } from "@/lib/format";
import { nomeProduto, nomeUtilizador } from "@/lib/selectors";
import type { TipoMovStock } from "@/lib/types";

const fmt = (n: number) => numero(n, n % 1 ? 2 : 0);

export function Historico() {
  const { db } = useStore();
  const [produtoId, setProdutoId] = useState("");
  const [tipo, setTipo] = useState<"" | TipoMovStock>("");
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");

  const lista = useMemo(
    () =>
      db.movStock
        .filter((m) => {
          if (produtoId && m.produtoId !== produtoId) return false;
          if (tipo && m.tipo !== tipo) return false;
          const dia = chaveDia(m.data);
          if (de && dia < de) return false;
          if (ate && dia > ate) return false;
          return true;
        })
        .sort((a, b) => b.data.localeCompare(a.data)),
    [db.movStock, produtoId, tipo, de, ate],
  );
  const pag = usePaginacao(lista, 12);
  const dataInvalida = !!de && !!ate && de > ate;

  function exportar() {
    const csv = paraCsv(
      ["data", "produto", "tipo", "quantidade", "local", "utilizador", "motivo"],
      lista.map((m) => [dataHora(m.data), nomeProduto(db, m.produtoId), ROTULO_TIPO_MOV[m.tipo], m.qtd, m.local === "loja" ? "Loja" : "Reserva", nomeUtilizador(db, m.utilizadorId), m.motivo]),
    );
    descarregarCsv(`movimentos-stock-${hojeChave()}.csv`, csv);
  }

  return (
    <Cartao>
      <CartaoCabecalho
        titulo="Histórico de movimentos"
        descricao="Todas as entradas, saídas, vendas, ajustes e transferências de stock."
        acao={
          <Botao variante="secundario" onClick={exportar} disabled={lista.length === 0}>
            <Download className="h-4 w-4" /> Exportar CSV
          </Botao>
        }
      />
      <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Campo rotulo="Produto">
          {(c) => (
            <Seleccao {...c} value={produtoId} onChange={(e) => setProdutoId(e.target.value)}>
              <option value="">Todos os produtos</option>
              {[...db.produtos]
                .sort((a, b) => a.nome.localeCompare(b.nome, "pt"))
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
            </Seleccao>
          )}
        </Campo>
        <Campo rotulo="Tipo de movimento">
          {(c) => (
            <Seleccao {...c} value={tipo} onChange={(e) => setTipo(e.target.value as "" | TipoMovStock)}>
              <option value="">Todos os tipos</option>
              {(Object.keys(ROTULO_TIPO_MOV) as TipoMovStock[]).map((t) => (
                <option key={t} value={t}>
                  {ROTULO_TIPO_MOV[t]}
                </option>
              ))}
            </Seleccao>
          )}
        </Campo>
        <Campo rotulo="De (data)" erro={dataInvalida ? "A data inicial é posterior à final." : undefined}>
          {(c) => <Entrada {...c} type="date" value={de} onChange={(e) => setDe(e.target.value)} />}
        </Campo>
        <Campo rotulo="Até (data)">{(c) => <Entrada {...c} type="date" value={ate} onChange={(e) => setAte(e.target.value)} />}</Campo>
      </div>

      {lista.length === 0 ? (
        <EstadoVazio
          titulo="Sem movimentos para mostrar"
          descricao="Não existem movimentos com estes filtros."
          acao={
            <Botao
              variante="secundario"
              onClick={() => {
                setProdutoId("");
                setTipo("");
                setDe("");
                setAte("");
              }}
            >
              Limpar filtros
            </Botao>
          }
        />
      ) : (
        <>
          <Tabela>
            <TCabecalho>
              <tr>
                <TH>Data</TH>
                <TH>Produto</TH>
                <TH>Tipo</TH>
                <TH direita>Quantidade</TH>
                <TH>Local</TH>
                <TH>Utilizador</TH>
                <TH>Motivo</TH>
              </tr>
            </TCabecalho>
            <TCorpo>
              {pag.visiveis.map((m) => (
                <TR key={m.id}>
                  <TD className="whitespace-nowrap">{dataHora(m.data)}</TD>
                  <TD className="font-medium">{nomeProduto(db, m.produtoId)}</TD>
                  <TD>
                    <Distintivo tom={m.tipo === "venda" || m.tipo === "perda" || m.tipo === "saida" ? "cinza" : m.tipo === "transferencia" ? "azul" : "verde"}>{ROTULO_TIPO_MOV[m.tipo]}</Distintivo>
                  </TD>
                  <TD direita className={m.tipo === "transferencia" ? "" : m.qtd < 0 ? "font-semibold text-red-700" : "font-semibold text-green-700"}>
                    {m.tipo !== "transferencia" && m.qtd > 0 ? "+" : ""}
                    {fmt(m.qtd)}
                  </TD>
                  <TD>{m.local === "loja" ? "Loja" : "Reserva"}</TD>
                  <TD>{nomeUtilizador(db, m.utilizadorId)}</TD>
                  <TD className="max-w-xs">{m.motivo}</TD>
                </TR>
              ))}
            </TCorpo>
          </Tabela>
          <Paginacao {...pag} />
        </>
      )}
    </Cartao>
  );
}
