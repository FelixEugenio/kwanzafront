"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { Printer } from "lucide-react";
import { Aviso, Botao } from "@/components/ui";
import { dia, kzTxt } from "@/components/rh/comuns";
import { nomeMes, useApi } from "@/lib/useApi";
import { rh } from "@/services/api/rh";
import { modoApi } from "@/services/api/config";
import { useAuth } from "@/store/AuthProvider";

export default function PaginaRecibo() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { estado } = useAuth();
  const { dados: r, erro } = useApi(() => (estado === "autenticado" ? rh.recibo(id) : Promise.resolve(null)), [id, estado]);

  useEffect(() => {
    if (estado === "anonimo") router.replace("/login");
  }, [estado, router]);

  if (!modoApi) return <p className="p-6 text-sm">Os recibos de vencimento só existem em modo API.</p>;
  if (erro) return <div className="p-6"><Aviso tom="vermelho">{erro}</Aviso></div>;
  if (!r) return <p className="p-6 text-sm text-slate-500">A carregar recibo…</p>;

  const d = r.detalhe;
  const proventos = d.linhas.filter((l) => l.tipo === "PROVENTO");
  const descontos = d.linhas.filter((l) => l.tipo === "DESCONTO");

  return (
    <div className="min-h-screen bg-slate-100 py-6 print:bg-white print:py-0">
      <div className="nao-imprimir mx-auto mb-4 flex max-w-[210mm] justify-end gap-2 px-4">
        <Botao variante="secundario" onClick={() => router.back()}>Voltar</Botao>
        <Botao onClick={() => window.print()}><Printer className="h-4 w-4" /> Imprimir</Botao>
      </div>
      <article className="area-impressao mx-auto max-w-[210mm] bg-white p-8 text-[13px] text-slate-900 shadow-card print:shadow-none">
        <header className="flex items-start justify-between border-b border-slate-300 pb-4">
          <div>
            <h1 className="text-lg font-bold">{d.empresa.nome || "Empresa"}</h1>
            {d.empresa.nif && <p>NIF: {d.empresa.nif}</p>}
            {d.empresa.morada && <p>{d.empresa.morada}</p>}
          </div>
          <div className="text-right">
            <p className="text-base font-bold">RECIBO DE VENCIMENTO</p>
            <p>{r.numero ?? "RASCUNHO (sem número)"}</p>
            <p>{nomeMes(d.periodo.mes)} de {d.periodo.ano}</p>
          </div>
        </header>

        <section className="grid grid-cols-2 gap-x-6 gap-y-1 border-b border-slate-300 py-3">
          <p><strong>Nome:</strong> {d.funcionario.nome}</p>
          <p><strong>Código:</strong> {d.funcionario.codigo}</p>
          <p><strong>Cargo:</strong> {d.funcionario.cargo || "—"}</p>
          <p><strong>Departamento:</strong> {d.funcionario.departamento || "—"}</p>
          <p><strong>BI:</strong> {d.funcionario.bi || "—"}</p>
          <p><strong>NIF:</strong> {d.funcionario.nif || "—"}</p>
          <p><strong>Nº INSS:</strong> {d.funcionario.numeroInss || "—"}</p>
          <p><strong>Admissão:</strong> {dia(d.funcionario.dataAdmissao)}</p>
          <p className="col-span-2"><strong>IBAN:</strong> {d.funcionario.iban || "—"}</p>
        </section>

        <section className="grid grid-cols-2 gap-6 py-3">
          <div>
            <h2 className="mb-1 border-b border-slate-300 font-semibold">Remunerações</h2>
            <table className="w-full">
              <tbody>
                {proventos.map((l, i) => (
                  <tr key={i}><td className="py-0.5">{l.descricao}</td><td className="py-0.5 text-right tabular-nums">{kzTxt(l.valor)}</td></tr>
                ))}
              </tbody>
              <tfoot><tr className="border-t border-slate-300 font-semibold"><td className="pt-1">Total bruto</td><td className="pt-1 text-right tabular-nums">{kzTxt(r.bruto)}</td></tr></tfoot>
            </table>
          </div>
          <div>
            <h2 className="mb-1 border-b border-slate-300 font-semibold">Descontos</h2>
            <table className="w-full">
              <tbody>
                {descontos.map((l, i) => (
                  <tr key={i}><td className="py-0.5">{l.descricao}</td><td className="py-0.5 text-right tabular-nums">{kzTxt(l.valor)}</td></tr>
                ))}
              </tbody>
              <tfoot><tr className="border-t border-slate-300 font-semibold"><td className="pt-1">Total descontos</td><td className="pt-1 text-right tabular-nums">{kzTxt(r.totalDescontos)}</td></tr></tfoot>
            </table>
          </div>
        </section>

        <section className="grid grid-cols-3 gap-3 border-y border-slate-300 py-3 text-xs">
          <p>Base tributável (INSS/IRT): <strong>{kzTxt(d.baseTributavel)}</strong></p>
          <p>Matéria coletável (IRT): <strong>{kzTxt(d.materiaColetavel)}</strong> · {d.escalaoIrt}.º escalão</p>
          <p>INSS da empresa (informativo): <strong>{kzTxt(r.inssEmpresa)}</strong></p>
        </section>

        <section className="flex items-center justify-between py-4">
          <span className="text-base font-bold">LÍQUIDO A RECEBER</span>
          <span className="text-xl font-bold tabular-nums">{kzTxt(r.liquido)}</span>
        </section>

        {d.avisos.length > 0 && <p className="nao-imprimir mb-3 rounded border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">Avisos: {d.avisos.join(" · ")}</p>}

        <section className="mt-10 grid grid-cols-2 gap-10 text-center text-xs">
          <div className="border-t border-slate-400 pt-1">O empregador</div>
          <div className="border-t border-slate-400 pt-1">O trabalhador (recebi o valor líquido acima)</div>
        </section>

        <footer className="mt-8 border-t border-slate-200 pt-2 text-[11px] text-slate-500">
          Documento de processamento interno. Não é um documento certificado pela AGT e não substitui as declarações oficiais (INSS, IRT).
          {!d.parametrosValidados && " Calculado com parâmetros legais ainda não validados por um contabilista."}
        </footer>
      </article>
    </div>
  );
}
