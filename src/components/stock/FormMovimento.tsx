"use client";

import { useState, type FormEvent } from "react";
import { useStore } from "@/store/StoreProvider";
import { useToast } from "@/components/ui/Toast";
import { Aviso, Botao, Campo, Cartao, CartaoCabecalho, Entrada, Seleccao } from "@/components/ui";
import { SeletorProduto } from "./SeletorProduto";
import { lerCampoNumero } from "@/lib/formnum";
import { numero } from "@/lib/format";
import type { EntradaMovStock } from "@/store/StoreProvider";

type Tipo = EntradaMovStock["tipo"];

const CONFIG: Record<Tipo, { titulo: string; descricao: string; qtdRotulo: string; botao: string; motivos: string[]; sucesso: string }> = {
  entrada: {
    titulo: "Entrada de mercadoria",
    descricao: "Registe mercadoria recebida que não vem de uma compra registada (ex.: oferta, devolução de cliente).",
    qtdRotulo: "Quantidade a entrar",
    botao: "Registar entrada",
    motivos: ["Mercadoria recebida", "Oferta de fornecedor", "Reposição de reserva"],
    sucesso: "Entrada registada com sucesso.",
  },
  saida: {
    titulo: "Saída de mercadoria",
    descricao: "Registe saídas que não são vendas (ex.: consumo interno, amostras).",
    qtdRotulo: "Quantidade a sair",
    botao: "Registar saída",
    motivos: ["Consumo interno", "Amostra", "Devolução ao fornecedor"],
    sucesso: "Saída registada com sucesso.",
  },
  ajuste: {
    titulo: "Ajuste de inventário",
    descricao: "Corrija o stock por diferença. Use um valor negativo para diminuir e positivo para aumentar.",
    qtdRotulo: "Variação (+ aumenta, − diminui)",
    botao: "Registar ajuste",
    motivos: ["Correção de contagem", "Erro de registo", "Ajuste de inventário"],
    sucesso: "Ajuste registado com sucesso.",
  },
  perda: {
    titulo: "Perdas e produtos danificados",
    descricao: "Registe produtos perdidos, danificados ou fora do prazo de validade. O stock é reduzido.",
    qtdRotulo: "Quantidade perdida",
    botao: "Registar perda",
    motivos: ["Produto danificado", "Fora do prazo de validade", "Extravio", "Quebra"],
    sucesso: "Perda registada com sucesso.",
  },
};

export function FormMovimento({ tipo }: { tipo: Tipo }) {
  const { db, movimentarStock } = useStore();
  const toast = useToast();
  const cfg = CONFIG[tipo];
  const produtos = db.produtos.filter((p) => p.ativo);

  const [produtoId, setProdutoId] = useState("");
  const [local, setLocal] = useState<"loja" | "reserva">("loja");
  const [qtd, setQtd] = useState("");
  const [motivo, setMotivo] = useState("");
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState("");

  const p = db.produtos.find((x) => x.id === produtoId);
  const atual = p ? (local === "loja" ? p.stock : p.stockReserva) : 0;
  const q = lerCampoNumero(qtd);
  const delta = Number.isNaN(q) ? 0 : tipo === "entrada" || tipo === "ajuste" ? q : -q;
  const resultado = atual + delta;

  async function aoSubmeter(ev: FormEvent) {
    ev.preventDefault();
    setErroGeral("");
    const e: Record<string, string> = {};
    if (!produtoId) e.produto = "Selecione um produto.";
    if (Number.isNaN(q) || q === 0) e.qtd = "Indique uma quantidade diferente de zero.";
    else if (tipo !== "ajuste" && q < 0) e.qtd = "A quantidade deve ser positiva.";
    if (!motivo.trim()) e.motivo = "Indique o motivo do movimento.";
    setErros(e);
    if (Object.keys(e).length > 0) return;
    const r = await movimentarStock({ produtoId, tipo, qtd: q, motivo, local });
    if (!r.ok) {
      setErroGeral(r.erro);
      toast.erro(r.erro);
      return;
    }
    toast.sucesso(cfg.sucesso);
    setQtd("");
    setMotivo("");
  }

  return (
    <Cartao>
      <CartaoCabecalho titulo={cfg.titulo} descricao={cfg.descricao} />
      <form onSubmit={aoSubmeter} noValidate className="grid gap-5 p-5 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          {erroGeral && <Aviso tom="vermelho">{erroGeral}</Aviso>}
          <SeletorProduto produtos={produtos} valor={produtoId} aoMudar={setProdutoId} erro={erros.produto} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Local" obrigatorio>
              {(c) => (
                <Seleccao {...c} value={local} onChange={(e) => setLocal(e.target.value as "loja" | "reserva")}>
                  <option value="loja">Loja</option>
                  <option value="reserva">Armazém de reserva</option>
                </Seleccao>
              )}
            </Campo>
            <Campo rotulo={cfg.qtdRotulo} obrigatorio erro={erros.qtd}>
              {(c) => <Entrada {...c} type="number" step="any" min={tipo === "ajuste" ? undefined : 0} value={qtd} onChange={(e) => setQtd(e.target.value)} />}
            </Campo>
          </div>
          <Campo rotulo="Motivo" obrigatorio erro={erros.motivo}>
            {(c) => <Entrada {...c} value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={120} placeholder="Descreva o motivo do movimento" />}
          </Campo>
          <div className="flex flex-wrap gap-1.5">
            {cfg.motivos.map((m) => (
              <button key={m} type="button" onClick={() => setMotivo(m)} className="rounded-full border border-slate-300 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50">
                {m}
              </button>
            ))}
          </div>
          <Botao type="submit">{cfg.botao}</Botao>
        </div>

        <aside className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm" aria-live="polite">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Resumo</p>
          {!p ? (
            <p className="mt-2 text-slate-500">Selecione um produto para ver o stock atual.</p>
          ) : (
            <dl className="mt-2 space-y-2">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Produto</dt>
                <dd className="text-right font-medium">{p.nome}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Stock atual ({local === "loja" ? "loja" : "reserva"})</dt>
                <dd className="font-medium">{numero(atual, atual % 1 ? 2 : 0)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Variação</dt>
                <dd className={delta < 0 ? "font-medium text-red-700" : "font-medium text-green-700"}>
                  {delta > 0 ? "+" : ""}
                  {numero(delta, delta % 1 ? 2 : 0)}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-t border-slate-200 pt-2">
                <dt className="text-slate-500">Stock após o movimento</dt>
                <dd className={resultado < 0 ? "font-bold text-red-700" : "font-bold text-slate-900"}>{numero(resultado, resultado % 1 ? 2 : 0)}</dd>
              </div>
              {resultado < 0 && (
                <p className="text-xs text-red-700">
                  {local === "loja" && db.config.stockNegativo
                    ? "O stock ficará negativo (permitido nas configurações)."
                    : "Stock insuficiente: o stock negativo está bloqueado."}
                </p>
              )}
            </dl>
          )}
        </aside>
      </form>
    </Cartao>
  );
}
