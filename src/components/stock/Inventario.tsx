"use client";

import { useMemo, useState } from "react";
import { ClipboardCheck } from "lucide-react";
import { useStore } from "@/store/StoreProvider";
import { useToast } from "@/components/ui/Toast";
import {
  Aviso,
  Botao,
  Campo,
  Cartao,
  CartaoCabecalho,
  CampoPesquisa,
  Entrada,
  EstadoVazio,
  Modal,
  Paginacao,
  Tabela,
  TCabecalho,
  TCorpo,
  TD,
  TH,
  TR,
  usePaginacao,
} from "@/components/ui";
import { lerCampoNumero } from "@/lib/formnum";
import { arredondar, kz, normalizar, numero } from "@/lib/format";
import { nomeCategoria } from "@/lib/selectors";

const fmt = (n: number) => numero(n, n % 1 ? 2 : 0);

export function Inventario() {
  const { db, inventarioFisico } = useStore();
  const toast = useToast();
  const [contagens, setContagens] = useState<Record<string, string>>({});
  const [q, setQ] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const [motivo, setMotivo] = useState("Inventário físico");
  const [erro, setErro] = useState("");

  const lista = useMemo(() => {
    const t = normalizar(q.trim());
    return db.produtos
      .filter((p) => p.ativo)
      .filter((p) => !t || normalizar(p.nome).includes(t) || p.codigo.toLowerCase().includes(t) || p.barras.includes(t))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
  }, [db.produtos, q]);
  const pag = usePaginacao(lista, 12);

  const analise = useMemo(() => {
    const diferencas: { produtoId: string; nome: string; sistema: number; contado: number; dif: number; custo: number }[] = [];
    const invalidos: string[] = [];
    let preenchidos = 0;
    for (const [id, txt] of Object.entries(contagens)) {
      if (txt.trim() === "") continue;
      preenchidos++;
      const p = db.produtos.find((x) => x.id === id);
      if (!p) continue;
      const n = lerCampoNumero(txt);
      if (Number.isNaN(n) || n < 0) {
        invalidos.push(p.nome);
        continue;
      }
      const dif = arredondar(n - p.stock);
      if (dif !== 0) diferencas.push({ produtoId: id, nome: p.nome, sistema: p.stock, contado: n, dif, custo: dif * p.custo });
    }
    return { diferencas, invalidos, preenchidos };
  }, [contagens, db.produtos]);

  async function aplicar() {
    setErro("");
    const r = await inventarioFisico(
      analise.diferencas.map((d) => ({ produtoId: d.produtoId, contado: d.contado })),
      motivo,
    );
    if (!r.ok) {
      setErro(r.erro);
      toast.erro(r.erro);
      return;
    }
    toast.sucesso(`Inventário aplicado: ${r.dados.ajustados} produto(s) ajustado(s).`);
    setContagens({});
    setConfirmar(false);
  }

  const valorDif = analise.diferencas.reduce((s, d) => s + d.custo, 0);

  return (
    <Cartao>
      <CartaoCabecalho
        titulo="Inventário físico"
        descricao="Introduza a quantidade contada na loja. Só os produtos preenchidos são comparados com o stock do sistema."
        acao={
          <div className="flex gap-2">
            <Botao variante="secundario" onClick={() => setContagens({})} disabled={analise.preenchidos === 0}>
              Limpar contagens
            </Botao>
            <Botao
              onClick={() => {
                setErro("");
                setConfirmar(true);
              }}
              disabled={analise.diferencas.length === 0 || analise.invalidos.length > 0}
            >
              <ClipboardCheck className="h-4 w-4" /> Rever e aplicar ({analise.diferencas.length})
            </Botao>
          </div>
        }
      />
      <div className="space-y-3 border-b border-slate-100 p-4">
        <CampoPesquisa valor={q} aoMudar={setQ} placeholder="Pesquisar produto, código ou barras…" rotulo="Pesquisar no inventário" className="max-w-md" />
        {analise.invalidos.length > 0 && <Aviso tom="vermelho">Contagem inválida em: {analise.invalidos.join(", ")}. Use números iguais ou superiores a zero.</Aviso>}
        <p className="text-xs text-slate-500">
          {analise.preenchidos} produto(s) contado(s) · {analise.diferencas.length} com diferença. O inventário atua sobre o stock da loja.
        </p>
      </div>

      {lista.length === 0 ? (
        <EstadoVazio titulo="Nenhum produto encontrado" descricao="Altere a pesquisa." />
      ) : (
        <>
          <Tabela>
            <TCabecalho>
              <tr>
                <TH>Produto</TH>
                <TH>Categoria</TH>
                <TH direita>Stock no sistema</TH>
                <TH direita>Quantidade contada</TH>
                <TH direita>Diferença</TH>
              </tr>
            </TCabecalho>
            <TCorpo>
              {pag.visiveis.map((p) => {
                const txt = contagens[p.id] ?? "";
                const n = lerCampoNumero(txt);
                const valido = txt.trim() !== "" && !Number.isNaN(n) && n >= 0;
                const dif = valido ? arredondar(n - p.stock) : null;
                return (
                  <TR key={p.id}>
                    <TD>
                      <p className="font-medium text-slate-900">{p.nome}</p>
                      <p className="text-xs text-slate-500">{p.codigo}</p>
                    </TD>
                    <TD>{nomeCategoria(db, p.categoriaId)}</TD>
                    <TD direita>{fmt(p.stock)}</TD>
                    <TD direita>
                      <Entrada
                        type="number"
                        min={0}
                        step="any"
                        value={txt}
                        onChange={(e) => setContagens((c) => ({ ...c, [p.id]: e.target.value }))}
                        aria-label={`Quantidade contada de ${p.nome}`}
                        aria-invalid={txt.trim() !== "" && !valido}
                        className="ml-auto h-9 w-28 text-right"
                      />
                    </TD>
                    <TD direita className={dif === null ? "text-slate-400" : dif < 0 ? "font-semibold text-red-700" : dif > 0 ? "font-semibold text-green-700" : "text-slate-500"}>
                      {dif === null ? "—" : `${dif > 0 ? "+" : ""}${fmt(dif)}`}
                    </TD>
                  </TR>
                );
              })}
            </TCorpo>
          </Tabela>
          <Paginacao {...pag} />
        </>
      )}

      <Modal
        aberto={confirmar}
        aoFechar={() => setConfirmar(false)}
        titulo="Confirmar inventário físico"
        descricao="O stock da loja destes produtos será substituído pela quantidade contada e ficará registado um movimento por produto."
        largura="lg"
        rodape={
          <>
            <Botao variante="secundario" onClick={() => setConfirmar(false)}>
              Voltar
            </Botao>
            <Botao onClick={aplicar} disabled={!motivo.trim()}>
              Aplicar {analise.diferencas.length} ajuste(s)
            </Botao>
          </>
        }
      >
        <div className="space-y-4">
          {erro && <Aviso tom="vermelho">{erro}</Aviso>}
          <Campo rotulo="Motivo / observação" obrigatorio erro={!motivo.trim() ? "Indique o motivo." : undefined}>
            {(c) => <Entrada {...c} value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={120} />}
          </Campo>
          <div className="max-h-[40vh] overflow-auto rounded-lg border border-slate-200">
            <Tabela>
              <TCabecalho>
                <tr>
                  <TH>Produto</TH>
                  <TH direita>Sistema</TH>
                  <TH direita>Contado</TH>
                  <TH direita>Diferença</TH>
                  <TH direita>Valor (custo)</TH>
                </tr>
              </TCabecalho>
              <TCorpo>
                {analise.diferencas.map((d) => (
                  <TR key={d.produtoId}>
                    <TD>{d.nome}</TD>
                    <TD direita>{fmt(d.sistema)}</TD>
                    <TD direita>{fmt(d.contado)}</TD>
                    <TD direita className={d.dif < 0 ? "font-semibold text-red-700" : "font-semibold text-green-700"}>
                      {d.dif > 0 ? "+" : ""}
                      {fmt(d.dif)}
                    </TD>
                    <TD direita>{kz(d.custo)}</TD>
                  </TR>
                ))}
              </TCorpo>
            </Tabela>
          </div>
          <p className="text-sm text-slate-700">
            Impacto total na valorização (custo): <strong className={valorDif < 0 ? "text-red-700" : "text-green-700"}>{kz(valorDif)}</strong>
          </p>
        </div>
      </Modal>
    </Cartao>
  );
}
