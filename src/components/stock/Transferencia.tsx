"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeftRight } from "lucide-react";
import { useStore } from "@/store/StoreProvider";
import { useToast } from "@/components/ui/Toast";
import { Aviso, Botao, Campo, Cartao, CartaoCabecalho, Entrada, Seleccao } from "@/components/ui";
import { SeletorProduto } from "./SeletorProduto";
import { lerCampoNumero } from "@/lib/formnum";
import { numero } from "@/lib/format";

export function Transferencia() {
  const { db, transferirStock } = useStore();
  const toast = useToast();
  const produtos = db.produtos.filter((p) => p.ativo);
  const [produtoId, setProdutoId] = useState("");
  const [de, setDe] = useState<"loja" | "reserva">("reserva");
  const [qtd, setQtd] = useState("");
  const [motivo, setMotivo] = useState("");
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState("");

  const p = db.produtos.find((x) => x.id === produtoId);
  const para = de === "loja" ? "reserva" : "loja";
  const nome = (l: "loja" | "reserva") => (l === "loja" ? "Loja" : "Armazém de reserva");

  async function aoSubmeter(ev: FormEvent) {
    ev.preventDefault();
    setErroGeral("");
    const q = lerCampoNumero(qtd);
    const e: Record<string, string> = {};
    if (!produtoId) e.produto = "Selecione um produto.";
    if (Number.isNaN(q) || q <= 0) e.qtd = "Indique uma quantidade superior a zero.";
    setErros(e);
    if (Object.keys(e).length > 0) return;
    const r = await transferirStock(produtoId, q, de, motivo);
    if (!r.ok) {
      setErroGeral(r.erro);
      toast.erro(r.erro);
      return;
    }
    toast.sucesso(`Transferência concluída: ${numero(q, q % 1 ? 2 : 0)} un. de ${nome(de).toLowerCase()} para ${nome(para).toLowerCase()}.`);
    setQtd("");
    setMotivo("");
  }

  return (
    <Cartao>
      <CartaoCabecalho titulo="Transferência entre armazéns" descricao="Mova stock entre a loja e o armazém de reserva. O stock total não se altera." />
      <form onSubmit={aoSubmeter} noValidate className="grid gap-5 p-5 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          {erroGeral && <Aviso tom="vermelho">{erroGeral}</Aviso>}
          <SeletorProduto produtos={produtos} valor={produtoId} aoMudar={setProdutoId} erro={erros.produto} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Sentido da transferência" obrigatorio>
              {(c) => (
                <Seleccao {...c} value={de} onChange={(e) => setDe(e.target.value as "loja" | "reserva")}>
                  <option value="reserva">Reserva → Loja</option>
                  <option value="loja">Loja → Reserva</option>
                </Seleccao>
              )}
            </Campo>
            <Campo rotulo="Quantidade" obrigatorio erro={erros.qtd}>
              {(c) => <Entrada {...c} type="number" min={0} step="any" value={qtd} onChange={(e) => setQtd(e.target.value)} />}
            </Campo>
          </div>
          <Campo rotulo="Motivo (opcional)">
            {(c) => <Entrada {...c} value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={120} placeholder="Ex.: Reposição das prateleiras" />}
          </Campo>
          <Botao type="submit">
            <ArrowLeftRight className="h-4 w-4" /> Transferir
          </Botao>
        </div>
        <aside className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm" aria-live="polite">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Resumo</p>
          {!p ? (
            <p className="mt-2 text-slate-500">Selecione um produto para ver o stock em cada local.</p>
          ) : (
            <dl className="mt-2 space-y-2">
              <div className="flex justify-between">
                <dt className="text-slate-500">Loja</dt>
                <dd className="font-medium">{numero(p.stock, p.stock % 1 ? 2 : 0)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Reserva</dt>
                <dd className="font-medium">{numero(p.stockReserva, p.stockReserva % 1 ? 2 : 0)}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2">
                <dt className="text-slate-500">Total</dt>
                <dd className="font-bold">{numero(p.stock + p.stockReserva, (p.stock + p.stockReserva) % 1 ? 2 : 0)}</dd>
              </div>
            </dl>
          )}
        </aside>
      </form>
    </Cartao>
  );
}
