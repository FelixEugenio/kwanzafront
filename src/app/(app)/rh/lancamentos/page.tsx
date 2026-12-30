"use client";

import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { AreaTexto, Aviso, Botao, CabecalhoPagina, Campo, Cartao, Distintivo, Entrada, EstadoVazio, Interruptor, Modal, Seleccao, Tabela, TCabecalho, TCorpo, TD, TH, TR } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { ErroCarga, SeletorFuncionario, dia, kzTxt, nomeFunc, useFuncionariosAtivos } from "@/components/rh/comuns";
import { MESES, nomeMes, useApi } from "@/lib/useApi";
import { hojeChave } from "@/lib/format";
import { mensagemErro } from "@/services/api/http";
import { rh } from "@/services/api/rh";
import { cn } from "@/lib/cn";

export default function PaginaLancamentos() {
  const [sep, setSep] = useState<"horas" | "ajustes">("horas");
  return (
    <>
      <CabecalhoPagina titulo="Horas extra e ajustes" descricao="Trabalho suplementar e prémios/descontos que entram na folha do mês." />
      <div className="mb-4 flex gap-1">
        {(["horas", "ajustes"] as const).map((s) => (
          <button key={s} onClick={() => setSep(s)} className={cn("rounded-lg px-4 py-2 text-sm font-medium", sep === s ? "bg-brand-700 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200")}>
            {s === "horas" ? "Horas extra" : "Prémios e descontos"}
          </button>
        ))}
      </div>
      {sep === "horas" ? <HorasExtra /> : <Ajustes />}
    </>
  );
}

function HorasExtra() {
  const toast = useToast();
  const { dados, erro, recarregar } = useApi(() => rh.horasExtra(), []);
  const { dados: funcionarios } = useFuncionariosAtivos();
  const [novo, setNovo] = useState(false);
  const [f, setF] = useState({ funcionarioId: "", data: hojeChave(), horas: "1", tipo: "NORMAL", obs: "" });
  const [erroForm, setErroForm] = useState("");

  async function registar(ev: FormEvent) {
    ev.preventDefault();
    const horas = Number(f.horas.replace(",", "."));
    if (!f.funcionarioId) return setErroForm("Selecione o funcionário.");
    if (!(horas > 0 && horas <= 24)) return setErroForm("Indique as horas (entre 0 e 24).");
    try {
      await rh.registarHoraExtra({ ...f, horas });
      toast.sucesso("Horas extra registadas.");
      setNovo(false);
      setErroForm("");
      void recarregar();
    } catch (e) {
      setErroForm(mensagemErro(e));
    }
  }

  return (
    <>
      <div className="mb-3 flex justify-end"><Botao onClick={() => setNovo(true)}><Plus className="h-4 w-4" /> Registar horas</Botao></div>
      {erro && <ErroCarga erro={erro} aoTentar={recarregar} />}
      <Cartao>
        {!dados || dados.itens.length === 0 ? <EstadoVazio titulo="Sem horas extra registadas" /> : (
          <Tabela>
            <TCabecalho><tr><TH>Funcionário</TH><TH>Data</TH><TH direita>Horas</TH><TH>Tipo</TH><TH>Observações</TH><TH direita>Ações</TH></tr></TCabecalho>
            <TCorpo>
              {dados.itens.map((x) => (
                <TR key={x.id}>
                  <TD className="font-medium">{nomeFunc(x.funcionario)}</TD><TD>{dia(x.data)}</TD><TD direita>{x.horas}</TD>
                  <TD>{x.tipo === "NORMAL" ? "Dia útil" : <Distintivo tom="amarelo">Descanso/feriado</Distintivo>}</TD><TD>{x.obs || "—"}</TD>
                  <TD direita><Botao tamanho="sm" variante="fantasma" aria-label="Apagar" onClick={async () => { try { await rh.apagarHoraExtra(x.id); void recarregar(); } catch (e) { toast.erro(mensagemErro(e)); } }}><Trash2 className="h-4 w-4" /></Botao></TD>
                </TR>
              ))}
            </TCorpo>
          </Tabela>
        )}
      </Cartao>
      {novo && (
        <Modal aberto aoFechar={() => setNovo(false)} titulo="Registar horas extra" largura="sm"
          rodape={<><Botao variante="secundario" onClick={() => setNovo(false)}>Cancelar</Botao><Botao type="submit" form="form-he">Registar</Botao></>}>
          <form id="form-he" onSubmit={registar} noValidate className="space-y-3">
            {erroForm && <Aviso tom="vermelho">{erroForm}</Aviso>}
            <SeletorFuncionario funcionarios={funcionarios ?? []} valor={f.funcionarioId} aoMudar={(v) => setF((s) => ({ ...s, funcionarioId: v }))} />
            <div className="grid grid-cols-2 gap-3">
              <Campo rotulo="Data" obrigatorio>{(p) => <Entrada {...p} type="date" value={f.data} onChange={(e) => setF((s) => ({ ...s, data: e.target.value }))} />}</Campo>
              <Campo rotulo="Horas" obrigatorio>{(p) => <Entrada {...p} inputMode="decimal" value={f.horas} onChange={(e) => setF((s) => ({ ...s, horas: e.target.value }))} />}</Campo>
            </div>
            <Aviso tom="azul">Ao sábado, domingo ou feriado o servidor classifica automaticamente como trabalho em descanso/feriado. As percentagens de majoração estão por validar.</Aviso>
            <Campo rotulo="Observações">{(p) => <AreaTexto {...p} value={f.obs} onChange={(e) => setF((s) => ({ ...s, obs: e.target.value }))} />}</Campo>
          </form>
        </Modal>
      )}
    </>
  );
}

function Ajustes() {
  const toast = useToast();
  const agora = new Date();
  const { dados, erro, recarregar } = useApi(() => rh.ajustes(), []);
  const { dados: funcionarios } = useFuncionariosAtivos();
  const [novo, setNovo] = useState(false);
  const [f, setF] = useState({ funcionarioId: "", ano: agora.getFullYear(), mes: agora.getMonth() + 1, tipo: "PROVENTO" as "PROVENTO" | "DESCONTO", descricao: "", valor: "", tributavel: true });
  const [erroForm, setErroForm] = useState("");

  async function registar(ev: FormEvent) {
    ev.preventDefault();
    const valor = f.valor.trim().replace(",", ".");
    if (!f.funcionarioId) return setErroForm("Selecione o funcionário.");
    if (f.descricao.trim().length < 2) return setErroForm("Indique a descrição.");
    if (!/^\d+(\.\d{1,2})?$/.test(valor)) return setErroForm("Indique um valor válido.");
    try {
      await rh.registarAjuste({ ...f, descricao: f.descricao.trim(), valor });
      toast.sucesso("Lançamento registado.");
      setNovo(false);
      setErroForm("");
      void recarregar();
    } catch (e) {
      setErroForm(mensagemErro(e));
    }
  }

  return (
    <>
      <div className="mb-3 flex justify-end"><Botao onClick={() => setNovo(true)}><Plus className="h-4 w-4" /> Novo lançamento</Botao></div>
      {erro && <ErroCarga erro={erro} aoTentar={recarregar} />}
      <Cartao>
        {!dados || dados.itens.length === 0 ? <EstadoVazio titulo="Sem lançamentos" descricao="Prémios, comissões, adiantamentos e descontos pontuais aparecem aqui." /> : (
          <Tabela>
            <TCabecalho><tr><TH>Funcionário</TH><TH>Mês</TH><TH>Tipo</TH><TH>Descrição</TH><TH direita>Valor</TH><TH direita>Ações</TH></tr></TCabecalho>
            <TCorpo>
              {dados.itens.map((x) => (
                <TR key={x.id}>
                  <TD className="font-medium">{nomeFunc(x.funcionario)}</TD><TD>{nomeMes(x.mes)} {x.ano}</TD>
                  <TD>{x.tipo === "PROVENTO" ? <Distintivo tom="verde">Provento{x.tributavel ? "" : " (isento)"}</Distintivo> : <Distintivo tom="vermelho">Desconto</Distintivo>}</TD>
                  <TD>{x.descricao}</TD><TD direita>{kzTxt(x.valor)}</TD>
                  <TD direita><Botao tamanho="sm" variante="fantasma" aria-label="Apagar" onClick={async () => { try { await rh.apagarAjuste(x.id); void recarregar(); } catch (e) { toast.erro(mensagemErro(e)); } }}><Trash2 className="h-4 w-4" /></Botao></TD>
                </TR>
              ))}
            </TCorpo>
          </Tabela>
        )}
      </Cartao>
      {novo && (
        <Modal aberto aoFechar={() => setNovo(false)} titulo="Novo lançamento" largura="md"
          rodape={<><Botao variante="secundario" onClick={() => setNovo(false)}>Cancelar</Botao><Botao type="submit" form="form-aj">Registar</Botao></>}>
          <form id="form-aj" onSubmit={registar} noValidate className="space-y-3">
            {erroForm && <Aviso tom="vermelho">{erroForm}</Aviso>}
            <SeletorFuncionario funcionarios={funcionarios ?? []} valor={f.funcionarioId} aoMudar={(v) => setF((s) => ({ ...s, funcionarioId: v }))} />
            <div className="grid grid-cols-3 gap-3">
              <Campo rotulo="Mês" obrigatorio>{(p) => <Seleccao {...p} value={f.mes} onChange={(e) => setF((s) => ({ ...s, mes: Number(e.target.value) }))}>{MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</Seleccao>}</Campo>
              <Campo rotulo="Ano" obrigatorio>{(p) => <Entrada {...p} type="number" value={f.ano} onChange={(e) => setF((s) => ({ ...s, ano: Number(e.target.value) }))} />}</Campo>
              <Campo rotulo="Tipo" obrigatorio>{(p) => <Seleccao {...p} value={f.tipo} onChange={(e) => setF((s) => ({ ...s, tipo: e.target.value as "PROVENTO" | "DESCONTO" }))}><option value="PROVENTO">Provento (prémio…)</option><option value="DESCONTO">Desconto (adiantamento…)</option></Seleccao>}</Campo>
            </div>
            <Campo rotulo="Descrição" obrigatorio>{(p) => <Entrada {...p} value={f.descricao} onChange={(e) => setF((s) => ({ ...s, descricao: e.target.value }))} />}</Campo>
            <Campo rotulo="Valor (Kz)" obrigatorio>{(p) => <Entrada {...p} inputMode="decimal" value={f.valor} onChange={(e) => setF((s) => ({ ...s, valor: e.target.value }))} />}</Campo>
            {f.tipo === "PROVENTO" && (
              <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
                <div><p className="text-sm font-medium text-slate-900">Sujeito a INSS e IRT</p><p className="text-xs text-slate-500">Desligue só para valores que a lei isenta (valide com o contabilista).</p></div>
                <Interruptor ligado={f.tributavel} aoMudar={(v) => setF((s) => ({ ...s, tributavel: v }))} rotulo="Tributável" />
              </div>
            )}
          </form>
        </Modal>
      )}
    </>
  );
}
