"use client";

import { useMemo } from "react";
import { useStore } from "@/store/StoreProvider";
import { Botao, Distintivo, Modal, Tabela, TCabecalho, TCorpo, TD, TH, TR, EstadoVazio } from "@/components/ui";
import { DistintivoStock } from "./DistintivoStock";
import { dataHora, kz, numero } from "@/lib/format";
import { nomeCategoria, nomeFornecedor, nomeUtilizador } from "@/lib/selectors";
import type { TipoMovStock } from "@/lib/types";

export const ROTULO_TIPO_MOV: Record<TipoMovStock, string> = {
  entrada: "Entrada",
  saida: "Saída",
  ajuste: "Ajuste",
  perda: "Perda",
  venda: "Venda",
  compra: "Compra",
  transferencia: "Transferência",
  devolucao: "Devolução",
  inventario: "Inventário",
};

export function ProdutoDetalhe({
  produtoId,
  aoFechar,
  aoEditar,
}: {
  produtoId: string;
  aoFechar: () => void;
  aoEditar?: () => void;
}) {
  const { db } = useStore();
  const p = db.produtos.find((x) => x.id === produtoId);
  const movs = useMemo(
    () => db.movStock.filter((m) => m.produtoId === produtoId).sort((a, b) => b.data.localeCompare(a.data)).slice(0, 25),
    [db.movStock, produtoId],
  );
  if (!p) return null;

  const taxa = db.taxas.find((t) => t.id === p.taxaId);
  const pct = taxa?.percentagem ?? 0;
  const baseSemImposto = p.preco / (1 + pct / 100);
  const margem = baseSemImposto - p.custo;
  const margemPct = baseSemImposto > 0 ? (margem / baseSemImposto) * 100 : 0;

  const Linha = ({ rotulo, valor }: { rotulo: string; valor: React.ReactNode }) => (
    <div className="flex items-start justify-between gap-3 border-b border-slate-100 py-2 text-sm">
      <dt className="text-slate-500">{rotulo}</dt>
      <dd className="text-right font-medium text-slate-900">{valor}</dd>
    </div>
  );

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={p.nome}
      descricao={`${p.codigo} · ${nomeCategoria(db, p.categoriaId)}`}
      largura="xl"
      rodape={
        <>
          {aoEditar && (
            <Botao variante="secundario" onClick={aoEditar}>
              Editar produto
            </Botao>
          )}
          <Botao onClick={aoFechar}>Fechar</Botao>
        </>
      }
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <dl>
          <Linha rotulo="Código de barras" valor={p.barras || "—"} />
          <Linha rotulo="Marca" valor={p.marca || "—"} />
          <Linha rotulo="Unidade de medida" valor={p.unidade} />
          <Linha rotulo="Fornecedor principal" valor={nomeFornecedor(db, p.fornecedorId)} />
          <Linha rotulo="Taxa de imposto" valor={taxa ? `${taxa.nome} (${taxa.percentagem}%)` : "—"} />
          <Linha rotulo="Estado" valor={p.ativo ? <Distintivo tom="verde">Ativo</Distintivo> : <Distintivo tom="cinza">Inativo</Distintivo>} />
        </dl>
        <dl>
          <Linha rotulo="Preço de custo" valor={kz(p.custo)} />
          <Linha rotulo="Preço de venda (imposto incluído)" valor={kz(p.preco)} />
          <Linha rotulo="Margem bruta estimada por unidade (sem imposto)" valor={`${kz(margem)} (${numero(margemPct, 1)}%)`} />
          <Linha rotulo="Stock na loja" valor={<span className="inline-flex items-center gap-2">{numero(p.stock, p.stock % 1 ? 2 : 0)} <DistintivoStock produto={p} /></span>} />
          <Linha rotulo="Stock na reserva" valor={numero(p.stockReserva, p.stockReserva % 1 ? 2 : 0)} />
          <Linha rotulo="Stock mínimo" valor={numero(p.stockMinimo, p.stockMinimo % 1 ? 2 : 0)} />
        </dl>
      </div>
      <p className="mt-2 text-xs text-slate-500">A margem é uma estimativa com base no custo registado; não corresponde ao lucro líquido.</p>

      <h3 className="mb-2 mt-6 text-sm font-semibold text-slate-900">Histórico de movimentos de stock</h3>
      <div className="overflow-hidden rounded-lg border border-slate-200">
        {movs.length === 0 ? (
          <EstadoVazio titulo="Sem movimentos registados" descricao="Os movimentos aparecem aqui após vendas, compras, ajustes ou transferências." />
        ) : (
          <Tabela>
            <TCabecalho>
              <tr>
                <TH>Data</TH>
                <TH>Tipo</TH>
                <TH direita>Quantidade</TH>
                <TH>Local</TH>
                <TH>Utilizador</TH>
                <TH>Motivo</TH>
              </tr>
            </TCabecalho>
            <TCorpo>
              {movs.map((m) => (
                <TR key={m.id}>
                  <TD className="whitespace-nowrap">{dataHora(m.data)}</TD>
                  <TD>{ROTULO_TIPO_MOV[m.tipo]}</TD>
                  <TD direita className={m.qtd < 0 ? "text-red-700" : "text-green-700"}>
                    {m.qtd > 0 ? "+" : ""}
                    {numero(m.qtd, m.qtd % 1 ? 2 : 0)}
                  </TD>
                  <TD>{m.local === "loja" ? "Loja" : "Reserva"}</TD>
                  <TD>{nomeUtilizador(db, m.utilizadorId)}</TD>
                  <TD>{m.motivo}</TD>
                </TR>
              ))}
            </TCorpo>
          </Tabela>
        )}
      </div>
    </Modal>
  );
}
