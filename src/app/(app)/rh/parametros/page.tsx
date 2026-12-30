"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Aviso, Botao, CabecalhoPagina, Cartao, Entrada, Interruptor } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { ErroCarga } from "@/components/rh/comuns";
import { useApi } from "@/lib/useApi";
import { kz } from "@/lib/format";
import { mensagemErro } from "@/services/api/http";
import { rh, type EscalaoIrt } from "@/services/api/rh";

const CAMPOS: { chave: string; nome: string; sufixo?: string; booleano?: boolean }[] = [
  { chave: "inssTrabalhadorPct", nome: "INSS trabalhador", sufixo: "%" },
  { chave: "inssEmpresaPct", nome: "INSS empresa", sufixo: "%" },
  { chave: "isencaoAlimentacaoTransporte", nome: "Isenção mensal de alimentação + transporte", sufixo: "Kz" },
  { chave: "horasSemanais", nome: "Horas semanais", sufixo: "h" },
  { chave: "divisorDiario", nome: "Divisor diário do salário", sufixo: "dias" },
  { chave: "diasFeriasAnuais", nome: "Dias de férias por ano", sufixo: "dias úteis" },
  { chave: "subsidioFeriasPct", nome: "Subsídio de férias", sufixo: "% do salário" },
  { chave: "subsidioNatalPct", nome: "Subsídio de Natal", sufixo: "% do salário" },
  { chave: "subsidioNatalMes", nome: "Mês de pagamento do subsídio de Natal", sufixo: "(1-12)" },
  { chave: "natalProporcional", nome: "Natal proporcional a quem entrou durante o ano", booleano: true },
  { chave: "extraPrimeiraFaixaPct", nome: "Horas extra: majoração 1.ª faixa", sufixo: "%" },
  { chave: "extraRestantesPct", nome: "Horas extra: majoração restantes", sufixo: "%" },
  { chave: "extraLimitePrimeiraFaixaHoras", nome: "Horas extra: limite anual da 1.ª faixa", sufixo: "h" },
  { chave: "extraDescansoFeriadoPct", nome: "Trabalho em descanso/feriado: majoração", sufixo: "%" },
];

export default function PaginaParametros() {
  const toast = useToast();
  const { dados, erro, recarregar } = useApi(() => rh.parametros(), []);
  const [valores, setValores] = useState<Record<string, string | boolean>>({});
  const [escaloes, setEscaloes] = useState<EscalaoIrt[]>([]);
  const [validadoPor, setValidadoPor] = useState("");
  const [aGuardar, setAGuardar] = useState(false);

  useEffect(() => {
    if (!dados) return;
    const v: Record<string, string | boolean> = {};
    for (const c of CAMPOS) {
      const x = dados.parametros[c.chave];
      v[c.chave] = c.booleano ? Boolean(x) : String(x ?? "");
    }
    setValores(v);
    setEscaloes(dados.parametros.irtEscaloes.map((e) => ({ ...e })));
    setValidadoPor(dados.validadoPor ?? "");
  }, [dados]);

  async function guardar(validado?: boolean) {
    const parametros: Record<string, unknown> = { irtEscaloes: escaloes };
    for (const c of CAMPOS) {
      const v = valores[c.chave];
      parametros[c.chave] = c.booleano ? Boolean(v) : Number(String(v).replace(",", "."));
    }
    setAGuardar(true);
    try {
      await rh.guardarParametros({ parametros, ...(validado !== undefined ? { validado, validadoPor: validadoPor.trim() || undefined } : {}) });
      toast.sucesso(validado ? "Parâmetros marcados como validados." : "Parâmetros guardados.");
      void recarregar();
    } catch (e) {
      toast.erro(mensagemErro(e));
    } finally {
      setAGuardar(false);
    }
  }

  if (erro) return <ErroCarga erro={erro} aoTentar={recarregar} />;
  if (!dados) return <p className="text-sm text-slate-500">A carregar…</p>;

  return (
    <>
      <CabecalhoPagina titulo="Parâmetros legais" descricao="Valores usados no cálculo dos recibos. Cada um indica se foi confirmado em fonte oficial ou se está «a validar»." />
      <div className="mb-4">
        {dados.validadoPorContabilista ? (
          <Aviso tom="verde" titulo="Validado">Marcado como validado por {dados.validadoPor ?? "—"}. Alterar qualquer valor remove esta marca.</Aviso>
        ) : (
          <Aviso tom="amarelo" titulo="Por validar">{dados.aviso}</Aviso>
        )}
      </div>

      <Cartao className="mb-4">
        <h2 className="border-b border-slate-100 px-5 py-3.5 text-sm font-semibold text-slate-900">Percentagens e prazos</h2>
        <ul className="divide-y divide-slate-100">
          {CAMPOS.map((c) => {
            const val = dados.validacao[c.chave];
            return (
              <li key={c.chave} className="grid gap-2 px-5 py-3 sm:grid-cols-[1fr_180px]">
                <div>
                  <p className="flex items-center gap-1.5 text-sm font-medium text-slate-900">
                    {val?.confirmado ? <CheckCircle2 className="h-4 w-4 text-green-600" aria-label="Confirmado" /> : <AlertTriangle className="h-4 w-4 text-amber-600" aria-label="A validar" />}
                    {c.nome}
                  </p>
                  <p className="text-xs text-slate-500">{val?.fonte}</p>
                </div>
                {c.booleano ? (
                  <Interruptor ligado={Boolean(valores[c.chave])} aoMudar={(v) => setValores((s) => ({ ...s, [c.chave]: v }))} rotulo={c.nome} />
                ) : (
                  <div className="flex items-center gap-2">
                    <Entrada inputMode="decimal" value={String(valores[c.chave] ?? "")} onChange={(e) => setValores((s) => ({ ...s, [c.chave]: e.target.value }))} aria-label={c.nome} />
                    {c.sufixo && <span className="whitespace-nowrap text-xs text-slate-500">{c.sufixo}</span>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Cartao>

      <Cartao className="mb-4">
        <h2 className="border-b border-slate-100 px-5 py-3.5 text-sm font-semibold text-slate-900">Tabela do IRT (trabalho dependente)</h2>
        <p className="px-5 pt-3 text-xs text-slate-500">{dados.validacao.irtEscaloes?.fonte}</p>
        <div className="overflow-x-auto p-5">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-slate-500"><th className="pb-2">Excesso de (Kz)</th><th className="pb-2">Parcela fixa (Kz)</th><th className="pb-2">Taxa (%)</th></tr></thead>
            <tbody>
              {escaloes.map((e, i) => (
                <tr key={i}>
                  {(["de", "parcelaFixa", "taxa"] as const).map((k) => (
                    <td key={k} className="pr-2 pb-1.5">
                      <Entrada inputMode="decimal" value={String(e[k])} disabled={k === "de" && i === 0}
                        onChange={(ev) => setEscaloes((l) => l.map((x, j) => (j === i ? { ...x, [k]: Number(ev.target.value.replace(",", ".")) || 0 } : x)))} aria-label={`${k} escalão ${i + 1}`} />
                    </td>
                  ))}
                  <td className="text-xs text-slate-400">{i === 0 ? "isento" : kz(e.de, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Cartao>

      <Cartao>
        <div className="flex flex-wrap items-end gap-3 p-5">
          <Botao onClick={() => void guardar()} aCarregar={aGuardar}>Guardar parâmetros</Botao>
          <div className="ml-auto flex flex-wrap items-end gap-2">
            <label className="block"><span className="mb-1 block text-xs font-medium text-slate-700">Validado por (nome do contabilista)</span>
              <Entrada value={validadoPor} onChange={(e) => setValidadoPor(e.target.value)} className="w-64" /></label>
            <Botao variante="secundario" disabled={!validadoPor.trim()} onClick={() => void guardar(true)} aCarregar={aGuardar}>Guardar e marcar como validado</Botao>
          </div>
        </div>
        <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">Marque como validado apenas depois de um contabilista/técnico habilitado ter conferido estes valores. Isto não torna o programa certificado.</p>
      </Cartao>
    </>
  );
}
