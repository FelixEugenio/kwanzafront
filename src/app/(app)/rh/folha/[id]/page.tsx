"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Lock, RefreshCw, Trash2, Wallet } from "lucide-react";
import { Aviso, Botao, CabecalhoPagina, Cartao, ConfirmarAcao, Indicador, Tabela, TCabecalho, TCorpo, TD, TH, TR } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { ErroCarga, EstadoDistintivo, kzTxt, nomeFunc } from "@/components/rh/comuns";
import { nomeMes, useApi } from "@/lib/useApi";
import { mensagemErro } from "@/services/api/http";
import { rh } from "@/services/api/rh";

export default function DetalheFolha() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { dados: f, erro, recarregar } = useApi(() => rh.folha(id), [id]);
  const { dados: resumo, recarregar: recarregarResumo } = useApi(() => rh.resumoFolha(id), [id]);
  const [confirmar, setConfirmar] = useState<"close" | "pay" | "apagar" | null>(null);
  const [aTrabalhar, setATrabalhar] = useState(false);

  async function executar(acao: "recalculate" | "close" | "pay") {
    setATrabalhar(true);
    try {
      await rh.acaoFolha(id, acao);
      toast.sucesso(acao === "recalculate" ? "Folha recalculada." : acao === "close" ? "Folha fechada: recibos numerados." : "Folha marcada como paga.");
      await Promise.all([recarregar(), recarregarResumo()]);
    } catch (e) {
      toast.erro(mensagemErro(e));
    } finally {
      setATrabalhar(false);
    }
  }

  if (erro) return <ErroCarga erro={erro} aoTentar={recarregar} />;
  if (!f) return <p className="text-sm text-slate-500">A carregar…</p>;
  const rascunho = f.estado === "RASCUNHO";

  return (
    <>
      <Link href="/rh/folha" className="nao-imprimir mb-2 inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900"><ArrowLeft className="h-4 w-4" /> Folhas</Link>
      <CabecalhoPagina
        titulo={`Folha de ${nomeMes(f.mes)} ${f.ano}`}
        descricao={`${f.funcionarios} funcionário(s)`}
        acoes={
          <div className="flex flex-wrap items-center gap-2">
            <EstadoDistintivo estado={f.estado} />
            {rascunho && (
              <>
                <Botao variante="secundario" aCarregar={aTrabalhar} onClick={() => void executar("recalculate")}><RefreshCw className="h-4 w-4" /> Recalcular</Botao>
                <Botao onClick={() => setConfirmar("close")}><Lock className="h-4 w-4" /> Fechar folha</Botao>
                <Botao variante="perigo" onClick={() => setConfirmar("apagar")}><Trash2 className="h-4 w-4" /> Apagar</Botao>
              </>
            )}
            {f.estado === "FECHADO" && <Botao onClick={() => setConfirmar("pay")}><Wallet className="h-4 w-4" /> Marcar como paga</Botao>}
          </div>
        }
      />
      {f.aviso && <div className="mb-4"><Aviso tom="amarelo" titulo="Parâmetros por validar">{f.aviso}</Aviso></div>}
      {rascunho && <div className="mb-4"><Aviso tom="azul">Rascunho: pode lançar faltas, horas extra e ajustes e depois recalcular. Ao fechar, os recibos são numerados e o mês fica bloqueado.</Aviso></div>}
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador rotulo="Total bruto" valor={kzTxt(f.totalBruto)} icone={<Wallet className="h-5 w-5" />} tom="azul" />
        <Indicador rotulo="Total líquido a pagar" valor={kzTxt(f.totalLiquido)} icone={<Wallet className="h-5 w-5" />} />
        <Indicador rotulo="INSS (trab. + empresa)" valor={kzTxt(resumo?.totalInss)} detalhe={resumo ? `Trab. ${kzTxt(resumo.inssTrabalhador)} · Emp. ${kzTxt(resumo.inssEmpresa)}` : undefined} icone={<Wallet className="h-5 w-5" />} tom="amarelo" />
        <Indicador rotulo="IRT retido" valor={kzTxt(f.totalIrt)} detalhe={`Custo total empresa ${kzTxt(f.custoTotalEmpresa)}`} icone={<Wallet className="h-5 w-5" />} tom="vermelho" />
      </div>
      <Cartao>
        <Tabela>
          <TCabecalho><tr><TH>Recibo</TH><TH>Funcionário</TH><TH direita>Bruto</TH><TH direita>INSS</TH><TH direita>IRT</TH><TH direita>Descontos</TH><TH direita>Líquido</TH><TH direita> </TH></tr></TCabecalho>
          <TCorpo>
            {f.recibos.map((r) => (
              <TR key={r.id} aoClicar={() => router.push(`/rh-recibo/${r.id}`)}>
                <TD>{r.numero ?? <span className="text-slate-400">rascunho</span>}</TD>
                <TD className="font-medium">{nomeFunc(r.funcionario)}</TD>
                <TD direita>{kzTxt(r.bruto)}</TD><TD direita>{kzTxt(r.inssTrabalhador)}</TD><TD direita>{kzTxt(r.irt)}</TD><TD direita>{kzTxt(r.totalDescontos)}</TD>
                <TD direita className="font-semibold">{kzTxt(r.liquido)}</TD>
                <TD direita><Link href={`/rh-recibo/${r.id}`} className="text-brand-700 underline" target="_blank">Recibo</Link></TD>
              </TR>
            ))}
          </TCorpo>
        </Tabela>
      </Cartao>
      {resumo && <p className="mt-3 text-xs text-slate-500">{resumo.nota}</p>}
      <ConfirmarAcao
        aberto={confirmar === "close"} aoFechar={() => setConfirmar(null)} perigo={false} textoConfirmar="Fechar folha" titulo="Fechar a folha?"
        mensagem="Os recibos serão numerados e os lançamentos deste mês (faltas, horas extra, ajustes) ficam bloqueados. Confirme que os valores foram revistos."
        aoConfirmar={() => void executar("close")}
      />
      <ConfirmarAcao
        aberto={confirmar === "pay"} aoFechar={() => setConfirmar(null)} perigo={false} textoConfirmar="Marcar como paga" titulo="Marcar a folha como paga?"
        mensagem="Isto apenas regista que os salários foram pagos; não faz transferências bancárias."
        aoConfirmar={() => void executar("pay")}
      />
      <ConfirmarAcao
        aberto={confirmar === "apagar"} aoFechar={() => setConfirmar(null)} textoConfirmar="Apagar" titulo="Apagar o rascunho?" mensagem="O rascunho e os seus recibos serão apagados. Pode voltar a processar o mês."
        aoConfirmar={async () => { try { await rh.apagarFolha(id); toast.sucesso("Rascunho apagado."); router.replace("/rh/folha"); } catch (e) { toast.erro(mensagemErro(e)); } }}
      />
    </>
  );
}
