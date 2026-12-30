"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CalendarPlus, Check, X } from "lucide-react";
import { useStore } from "@/store/StoreProvider";
import { Aviso, Botao, CabecalhoPagina, Campo, Cartao, Entrada, EstadoVazio, Modal, Seleccao, Tabela, TCabecalho, TCorpo, TD, TH, TR, AreaTexto } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { ErroCarga, EstadoDistintivo, SeletorFuncionario, dia, nomeFunc, useFuncionariosAtivos } from "@/components/rh/comuns";
import { useApi } from "@/lib/useApi";
import { hojeChave } from "@/lib/format";
import { mensagemErro } from "@/services/api/http";
import { rh, type Ferias, type SaldoFerias } from "@/services/api/rh";

export default function PaginaFerias() {
  const { pode } = useStore();
  const podeGerir = pode("rh.gerir");
  const toast = useToast();
  const [estado, setEstado] = useState("");
  const [ano, setAno] = useState(new Date().getFullYear());
  const { dados, erro, recarregar } = useApi(() => rh.ferias({ estado, ano }), [estado, ano]);
  const [marcar, setMarcar] = useState(false);
  const [decisao, setDecisao] = useState<{ ferias: Ferias; acao: "approve" | "reject" | "cancel" } | null>(null);

  const rotulo = { approve: "Aprovar", reject: "Rejeitar", cancel: "Cancelar" } as const;

  return (
    <>
      <CabecalhoPagina
        titulo="Férias"
        descricao="Direito anual, marcação, aprovação e subsídio de férias."
        acoes={<Botao onClick={() => setMarcar(true)} disabled={!podeGerir}><CalendarPlus className="h-4 w-4" /> Marcar férias</Botao>}
      />
      {erro && <ErroCarga erro={erro} aoTentar={recarregar} />}
      <Cartao>
        <div className="flex flex-wrap gap-3 border-b border-slate-100 p-4">
          <Seleccao value={estado} onChange={(e) => setEstado(e.target.value)} aria-label="Filtrar por estado" className="w-48">
            <option value="">Todos os estados</option>
            <option value="PEDIDA">Pedidas</option>
            <option value="APROVADA">Aprovadas</option>
            <option value="REJEITADA">Rejeitadas</option>
            <option value="CANCELADA">Canceladas</option>
          </Seleccao>
          <Entrada type="number" value={ano} onChange={(e) => setAno(Number(e.target.value) || new Date().getFullYear())} aria-label="Ano" className="w-28" />
        </div>
        {!dados || dados.itens.length === 0 ? (
          <EstadoVazio titulo="Sem marcações" descricao="Ainda não há férias marcadas para estes filtros." />
        ) : (
          <Tabela>
            <TCabecalho>
              <tr><TH>Funcionário</TH><TH>Período</TH><TH direita>Dias úteis</TH><TH>Estado</TH><TH>Subsídio</TH><TH direita>Ações</TH></tr>
            </TCabecalho>
            <TCorpo>
              {dados.itens.map((f) => (
                <TR key={f.id}>
                  <TD className="font-medium">{nomeFunc(f.funcionario)}</TD>
                  <TD>{dia(f.inicio)} – {dia(f.fim)}</TD>
                  <TD direita>{f.diasUteis}</TD>
                  <TD><EstadoDistintivo estado={f.estado} /></TD>
                  <TD>{f.pagaSubsidio ? "Paga subsídio" : "—"}</TD>
                  <TD direita>
                    {podeGerir && (
                      <div className="flex justify-end gap-1">
                        {f.estado === "PEDIDA" && (
                          <>
                            <Botao tamanho="sm" onClick={() => setDecisao({ ferias: f, acao: "approve" })}><Check className="h-4 w-4" /> Aprovar</Botao>
                            <Botao tamanho="sm" variante="secundario" onClick={() => setDecisao({ ferias: f, acao: "reject" })}><X className="h-4 w-4" /> Rejeitar</Botao>
                          </>
                        )}
                        {(f.estado === "PEDIDA" || f.estado === "APROVADA") && (
                          <Botao tamanho="sm" variante="fantasma" onClick={() => setDecisao({ ferias: f, acao: "cancel" })}>Cancelar</Botao>
                        )}
                      </div>
                    )}
                  </TD>
                </TR>
              ))}
            </TCorpo>
          </Tabela>
        )}
      </Cartao>
      {marcar && <MarcarModal aoFechar={() => setMarcar(false)} aoConcluir={() => { setMarcar(false); void recarregar(); }} />}
      {decisao && (
        <DecisaoModal
          titulo={`${rotulo[decisao.acao]} férias`}
          descricao={`${nomeFunc(decisao.ferias.funcionario)} · ${dia(decisao.ferias.inicio)} – ${dia(decisao.ferias.fim)}`}
          rotuloBotao={rotulo[decisao.acao]}
          aoFechar={() => setDecisao(null)}
          aoConfirmar={async (nota) => {
            try {
              await rh.decidirFerias(decisao.ferias.id, decisao.acao, nota);
              toast.sucesso("Marcação atualizada.");
              setDecisao(null);
              void recarregar();
            } catch (e) {
              toast.erro(mensagemErro(e));
            }
          }}
        />
      )}
    </>
  );
}

function DecisaoModal({ titulo, descricao, rotuloBotao, aoFechar, aoConfirmar }: { titulo: string; descricao: string; rotuloBotao: string; aoFechar: () => void; aoConfirmar: (nota: string) => Promise<void> }) {
  const [nota, setNota] = useState("");
  const [a, setA] = useState(false);
  return (
    <Modal aberto aoFechar={aoFechar} titulo={titulo} descricao={descricao} largura="sm"
      rodape={<><Botao variante="secundario" onClick={aoFechar}>Voltar</Botao><Botao aCarregar={a} onClick={async () => { setA(true); await aoConfirmar(nota); setA(false); }}>{rotuloBotao}</Botao></>}>
      <Campo rotulo="Nota (opcional)">{(p) => <AreaTexto {...p} value={nota} onChange={(e) => setNota(e.target.value)} />}</Campo>
    </Modal>
  );
}

function MarcarModal({ aoFechar, aoConcluir }: { aoFechar: () => void; aoConcluir: () => void }) {
  const toast = useToast();
  const { dados: funcionarios } = useFuncionariosAtivos();
  const [funcionarioId, setFuncionarioId] = useState("");
  const [inicio, setInicio] = useState(hojeChave());
  const [fim, setFim] = useState(hojeChave());
  const [obs, setObs] = useState("");
  const [erro, setErro] = useState("");
  const [avisos, setAvisos] = useState<string[]>([]);
  const [saldo, setSaldo] = useState<SaldoFerias | null>(null);
  const [aGuardar, setAGuardar] = useState(false);

  useEffect(() => {
    setSaldo(null);
    if (!funcionarioId) return;
    rh.saldoFerias(funcionarioId, Number(inicio.slice(0, 4)) || new Date().getFullYear()).then(setSaldo).catch(() => setSaldo(null));
  }, [funcionarioId, inicio]);

  async function submeter(ev: FormEvent) {
    ev.preventDefault();
    setErro("");
    if (!funcionarioId) return setErro("Selecione o funcionário.");
    if (fim < inicio) return setErro("A data final é anterior à inicial.");
    setAGuardar(true);
    try {
      const r = await rh.marcarFerias({ funcionarioId, inicio, fim, obs });
      toast.sucesso(`Férias pedidas: ${r.diasUteis} dia(s) útil(eis).`);
      if (r.avisos?.length) {
        setAvisos(r.avisos);
      } else aoConcluir();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setAGuardar(false);
    }
  }

  return (
    <Modal aberto aoFechar={avisos.length ? aoConcluir : aoFechar} titulo="Marcar férias" largura="md"
      rodape={avisos.length ? <Botao onClick={aoConcluir}>Fechar</Botao> : <><Botao variante="secundario" onClick={aoFechar}>Cancelar</Botao><Botao type="submit" form="form-ferias" aCarregar={aGuardar}>Pedir férias</Botao></>}>
      {avisos.length > 0 ? (
        <Aviso tom="amarelo" titulo="Marcação registada com avisos">{avisos.join(" ")}</Aviso>
      ) : (
        <form id="form-ferias" onSubmit={submeter} noValidate className="space-y-3">
          {erro && <Aviso tom="vermelho">{erro}</Aviso>}
          <SeletorFuncionario funcionarios={funcionarios ?? []} valor={funcionarioId} aoMudar={setFuncionarioId} />
          {saldo && (
            <p className="text-xs text-slate-600">
              {saldo.ano}: direito {saldo.direito} dias úteis · aprovados {saldo.aprovados} · pedidos {saldo.pedidos} · <strong>disponível {saldo.disponivel}</strong>
              {!saldo.validado && " (regra a validar)"}
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="Início" obrigatorio>{(p) => <Entrada {...p} type="date" value={inicio} onChange={(e) => { setInicio(e.target.value); if (fim < e.target.value) setFim(e.target.value); }} />}</Campo>
            <Campo rotulo="Fim" obrigatorio>{(p) => <Entrada {...p} type="date" value={fim} onChange={(e) => setFim(e.target.value)} />}</Campo>
          </div>
          <Campo rotulo="Observações">{(p) => <AreaTexto {...p} value={obs} onChange={(e) => setObs(e.target.value)} />}</Campo>
          <p className="text-xs text-slate-500">Os dias úteis excluem fins de semana e feriados nacionais.</p>
        </form>
      )}
    </Modal>
  );
}
