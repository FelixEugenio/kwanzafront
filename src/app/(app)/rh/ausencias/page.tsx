"use client";

import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useStore } from "@/store/StoreProvider";
import { AreaTexto, Aviso, Botao, CabecalhoPagina, Campo, Cartao, Distintivo, Entrada, EstadoVazio, Interruptor, Modal, Seleccao, Tabela, TCabecalho, TCorpo, TD, TH, TR, ConfirmarAcao } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { ErroCarga, SeletorFuncionario, dia, nomeFunc, useFuncionariosAtivos } from "@/components/rh/comuns";
import { useApi } from "@/lib/useApi";
import { hojeChave } from "@/lib/format";
import { mensagemErro } from "@/services/api/http";
import { rh } from "@/services/api/rh";
import { cn } from "@/lib/cn";

export default function PaginaAusencias() {
  const [separador, setSeparador] = useState<"faltas" | "folgas">("faltas");
  return (
    <>
      <CabecalhoPagina titulo="Faltas e folgas" descricao="Registo de faltas (com motivo e se são pagas) e de folgas/compensações." />
      <div className="mb-4 flex gap-1">
        {(["faltas", "folgas"] as const).map((s) => (
          <button key={s} onClick={() => setSeparador(s)} className={cn("rounded-lg px-4 py-2 text-sm font-medium", separador === s ? "bg-brand-700 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200")}>
            {s === "faltas" ? "Faltas" : "Folgas"}
          </button>
        ))}
      </div>
      {separador === "faltas" ? <Faltas /> : <Folgas />}
    </>
  );
}

function Faltas() {
  const { pode } = useStore();
  const podeGerir = pode("rh.gerir");
  const toast = useToast();
  const { dados, erro, recarregar } = useApi(() => rh.faltas(), []);
  const { dados: motivos } = useApi(() => rh.motivosFalta(), []);
  const [novo, setNovo] = useState(false);
  const [apagar, setApagar] = useState<string | null>(null);
  const nomeMotivo = (c: string) => motivos?.motivos.find((m) => m.codigo === c)?.descricao ?? c;

  return (
    <>
      <div className="mb-3 flex justify-end">
        <Botao onClick={() => setNovo(true)} disabled={!podeGerir}><Plus className="h-4 w-4" /> Registar falta</Botao>
      </div>
      {erro && <ErroCarga erro={erro} aoTentar={recarregar} />}
      <Cartao>
        {!dados || dados.itens.length === 0 ? <EstadoVazio titulo="Sem faltas registadas" /> : (
          <Tabela>
            <TCabecalho><tr><TH>Funcionário</TH><TH>Período</TH><TH direita>Dias úteis</TH><TH>Motivo</TH><TH>Tipo</TH><TH>Desconta?</TH><TH direita>Ações</TH></tr></TCabecalho>
            <TCorpo>
              {dados.itens.map((f) => (
                <TR key={f.id}>
                  <TD className="font-medium">{nomeFunc(f.funcionario)}</TD>
                  <TD>{dia(f.inicio)}{f.fim !== f.inicio && ` – ${dia(f.fim)}`}</TD>
                  <TD direita>{f.diasUteis}</TD>
                  <TD>{nomeMotivo(f.motivo)}</TD>
                  <TD>{f.justificada ? <Distintivo tom="verde">Justificada</Distintivo> : <Distintivo tom="vermelho">Injustificada</Distintivo>}</TD>
                  <TD>{f.paga ? "Não (dia pago)" : "Sim"}</TD>
                  <TD direita>{podeGerir && <Botao tamanho="sm" variante="fantasma" onClick={() => setApagar(f.id)} aria-label="Apagar falta"><Trash2 className="h-4 w-4" /></Botao>}</TD>
                </TR>
              ))}
            </TCorpo>
          </Tabela>
        )}
      </Cartao>
      {novo && <FaltaModal motivos={motivos?.motivos ?? []} aoFechar={() => setNovo(false)} aoConcluir={() => { setNovo(false); void recarregar(); }} />}
      <ConfirmarAcao aberto={!!apagar} aoFechar={() => setApagar(null)} titulo="Apagar falta?" mensagem="O registo será removido (só é possível enquanto a folha desse mês não estiver fechada)."
        textoConfirmar="Apagar" aoConfirmar={async () => { try { await rh.apagarFalta(apagar!); toast.sucesso("Falta apagada."); void recarregar(); } catch (e) { toast.erro(mensagemErro(e)); } }} />
    </>
  );
}

function FaltaModal({ motivos, aoFechar, aoConcluir }: { motivos: { codigo: string; descricao: string; limiteDias: number | null; remuneradaPorOmissao: boolean }[]; aoFechar: () => void; aoConcluir: () => void }) {
  const toast = useToast();
  const { dados: funcionarios } = useFuncionariosAtivos();
  const [funcionarioId, setFuncionarioId] = useState("");
  const [inicio, setInicio] = useState(hojeChave());
  const [fim, setFim] = useState(hojeChave());
  const [motivo, setMotivo] = useState("INJUSTIFICADA");
  const [paga, setPaga] = useState<boolean | null>(null);
  const [documento, setDocumento] = useState("");
  const [obs, setObs] = useState("");
  const [erro, setErro] = useState("");
  const [avisos, setAvisos] = useState<string[]>([]);
  const [aGuardar, setAGuardar] = useState(false);
  const m = motivos.find((x) => x.codigo === motivo);
  const pagaEfetiva = paga ?? m?.remuneradaPorOmissao ?? false;

  async function submeter(ev: FormEvent) {
    ev.preventDefault();
    setErro("");
    if (!funcionarioId) return setErro("Selecione o funcionário.");
    if (fim < inicio) return setErro("A data final é anterior à inicial.");
    setAGuardar(true);
    try {
      const r = await rh.registarFalta({ funcionarioId, inicio, fim, motivo, paga: pagaEfetiva, obs, documento });
      toast.sucesso(`Falta registada (${r.diasUteis} dia(s) útil(eis)).`);
      if (r.avisos?.length) setAvisos(r.avisos);
      else aoConcluir();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setAGuardar(false);
    }
  }

  return (
    <Modal aberto aoFechar={avisos.length ? aoConcluir : aoFechar} titulo="Registar falta"
      rodape={avisos.length ? <Botao onClick={aoConcluir}>Fechar</Botao> : <><Botao variante="secundario" onClick={aoFechar}>Cancelar</Botao><Botao type="submit" form="form-falta" aCarregar={aGuardar}>Registar</Botao></>}>
      {avisos.length ? <Aviso tom="amarelo" titulo="Falta registada com avisos">{avisos.join(" ")}</Aviso> : (
        <form id="form-falta" onSubmit={submeter} noValidate className="space-y-3">
          {erro && <Aviso tom="vermelho">{erro}</Aviso>}
          <SeletorFuncionario funcionarios={funcionarios ?? []} valor={funcionarioId} aoMudar={setFuncionarioId} />
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="Início" obrigatorio>{(p) => <Entrada {...p} type="date" value={inicio} onChange={(e) => { setInicio(e.target.value); if (fim < e.target.value) setFim(e.target.value); }} />}</Campo>
            <Campo rotulo="Fim" obrigatorio>{(p) => <Entrada {...p} type="date" value={fim} onChange={(e) => setFim(e.target.value)} />}</Campo>
          </div>
          <Campo rotulo="Motivo" obrigatorio>
            {(p) => <Seleccao {...p} value={motivo} onChange={(e) => { setMotivo(e.target.value); setPaga(null); }}>{motivos.map((x) => <option key={x.codigo} value={x.codigo}>{x.descricao}</option>)}</Seleccao>}
          </Campo>
          <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
            <div>
              <p className="text-sm font-medium text-slate-900">Dia pago pelo empregador</p>
              <p className="text-xs text-slate-500">Se desligado, o dia é descontado no salário. Valor por omissão do catálogo (a validar).</p>
            </div>
            <Interruptor ligado={pagaEfetiva} aoMudar={setPaga} rotulo="Dia pago" />
          </div>
          <Campo rotulo="Documento comprovativo (referência)">{(p) => <Entrada {...p} value={documento} onChange={(e) => setDocumento(e.target.value)} />}</Campo>
          <Campo rotulo="Observações">{(p) => <AreaTexto {...p} value={obs} onChange={(e) => setObs(e.target.value)} />}</Campo>
        </form>
      )}
    </Modal>
  );
}

function Folgas() {
  const { pode } = useStore();
  const podeGerir = pode("rh.gerir");
  const toast = useToast();
  const { dados, erro, recarregar } = useApi(() => rh.folgas(), []);
  const { dados: funcionarios } = useFuncionariosAtivos();
  const [novo, setNovo] = useState(false);
  const [f, setF] = useState({ funcionarioId: "", data: hojeChave(), tipo: "FOLGA", obs: "" });
  const [erroForm, setErroForm] = useState("");

  async function registar(ev: FormEvent) {
    ev.preventDefault();
    if (!f.funcionarioId) return setErroForm("Selecione o funcionário.");
    try {
      await rh.registarFolga(f);
      toast.sucesso("Folga registada.");
      setNovo(false);
      setErroForm("");
      void recarregar();
    } catch (e) {
      setErroForm(mensagemErro(e));
    }
  }

  return (
    <>
      <div className="mb-3 flex justify-end"><Botao onClick={() => setNovo(true)} disabled={!podeGerir}><Plus className="h-4 w-4" /> Registar folga</Botao></div>
      {erro && <ErroCarga erro={erro} aoTentar={recarregar} />}
      <Cartao>
        {!dados || dados.itens.length === 0 ? <EstadoVazio titulo="Sem folgas registadas" /> : (
          <Tabela>
            <TCabecalho><tr><TH>Funcionário</TH><TH>Data</TH><TH>Tipo</TH><TH>Observações</TH><TH direita>Ações</TH></tr></TCabecalho>
            <TCorpo>
              {dados.itens.map((x) => (
                <TR key={x.id}>
                  <TD className="font-medium">{nomeFunc(x.funcionario)}</TD><TD>{dia(x.data)}</TD><TD>{x.tipo}</TD><TD>{x.obs || "—"}</TD>
                  <TD direita>{podeGerir && <Botao tamanho="sm" variante="fantasma" aria-label="Apagar folga" onClick={async () => { try { await rh.apagarFolga(x.id); void recarregar(); } catch (e) { toast.erro(mensagemErro(e)); } }}><Trash2 className="h-4 w-4" /></Botao>}</TD>
                </TR>
              ))}
            </TCorpo>
          </Tabela>
        )}
      </Cartao>
      {novo && (
        <Modal aberto aoFechar={() => setNovo(false)} titulo="Registar folga" largura="sm"
          rodape={<><Botao variante="secundario" onClick={() => setNovo(false)}>Cancelar</Botao><Botao type="submit" form="form-folga">Registar</Botao></>}>
          <form id="form-folga" onSubmit={registar} noValidate className="space-y-3">
            {erroForm && <Aviso tom="vermelho">{erroForm}</Aviso>}
            <SeletorFuncionario funcionarios={funcionarios ?? []} valor={f.funcionarioId} aoMudar={(v) => setF((s) => ({ ...s, funcionarioId: v }))} />
            <Campo rotulo="Data" obrigatorio>{(p) => <Entrada {...p} type="date" value={f.data} onChange={(e) => setF((s) => ({ ...s, data: e.target.value }))} />}</Campo>
            <Campo rotulo="Tipo">
              {(p) => <Seleccao {...p} value={f.tipo} onChange={(e) => setF((s) => ({ ...s, tipo: e.target.value }))}><option value="FOLGA">Folga</option><option value="COMPENSACAO">Compensação</option><option value="PONTE">Ponte</option><option value="OUTRA">Outra</option></Seleccao>}
            </Campo>
            <Campo rotulo="Observações">{(p) => <AreaTexto {...p} value={f.obs} onChange={(e) => setF((s) => ({ ...s, obs: e.target.value }))} />}</Campo>
          </form>
        </Modal>
      )}
    </>
  );
}
