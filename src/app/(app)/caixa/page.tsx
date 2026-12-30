"use client";

import { useMemo, useState } from "react";
import { ArrowDownCircle, ArrowUpCircle, Banknote, CreditCard, Eye, Lock, Printer, Wallet } from "lucide-react";
import { useStore } from "@/store/StoreProvider";
import { useToast } from "@/components/ui/Toast";
import {
  Aviso,
  AreaTexto,
  Botao,
  CabecalhoPagina,
  Campo,
  Cartao,
  CartaoCabecalho,
  Distintivo,
  Entrada,
  EstadoVazio,
  Indicador,
  Modal,
  Paginacao,
  Seleccao,
  TCabecalho,
  TCorpo,
  TD,
  TH,
  TR,
  Tabela,
  usePaginacao,
} from "@/components/ui";
import { arredondar, chaveDia, dataCurta, dataHora, kz } from "@/lib/format";
import { lerNumero } from "@/lib/csv";
import { METODOS_PAGAMENTO } from "@/lib/constants";
import { movimentosDaSessao, nomeUtilizador, saldoGaveta, sessaoAberta, totaisPorMetodo } from "@/lib/selectors";
import type { BaseDados, MovCaixa, SessaoCaixa, TipoMovCaixa } from "@/lib/types";

const NOMES_TIPO: Record<TipoMovCaixa, string> = {
  abertura: "Abertura de caixa",
  venda: "Venda",
  recebimento: "Recebimento",
  despesa: "Despesa",
  entrada: "Entrada manual",
  saida: "Saída manual",
  devolucao: "Devolução",
};

const TIPOS: TipoMovCaixa[] = ["abertura", "venda", "recebimento", "devolucao", "despesa", "entrada", "saida"];

function Valor({ v }: { v: number }) {
  return <span className={v < 0 ? "font-medium text-red-700" : "font-medium text-green-700"}>{kz(v)}</span>;
}

function Metodo({ metodo }: { metodo: string }) {
  return metodo === "Dinheiro" ? (
    <Distintivo tom="verde">
      <Banknote className="h-3 w-3" aria-hidden /> Dinheiro físico
    </Distintivo>
  ) : (
    <Distintivo tom="azul">
      <CreditCard className="h-3 w-3" aria-hidden /> {metodo}
    </Distintivo>
  );
}

function calcularResumo(db: BaseDados, s: SessaoCaixa) {
  const movs = movimentosDaSessao(db, s.id);
  const soma = (f: (m: MovCaixa) => boolean) => arredondar(movs.filter(f).reduce((a, m) => a + m.valor, 0));
  return {
    vendas: totaisPorMetodo(movs.filter((m) => m.tipo === "venda" || m.tipo === "recebimento")),
    devolucoes: totaisPorMetodo(movs.filter((m) => m.tipo === "devolucao")),
    despesas: soma((m) => m.tipo === "despesa"),
    entradas: soma((m) => m.tipo === "entrada"),
    saidas: soma((m) => m.tipo === "saida"),
    esperado: s.esperado ?? saldoGaveta(db, s.id),
  };
}

function LinhaResumo({ rotulo, valor, destaque, nota }: { rotulo: string; valor: string; destaque?: boolean; nota?: string }) {
  return (
    <div className={`flex items-start justify-between gap-4 py-1.5 text-sm ${destaque ? "border-t border-slate-300 pt-2 font-semibold" : ""}`}>
      <span className="text-slate-700">
        {rotulo}
        {nota && <span className="block text-xs font-normal text-slate-500">{nota}</span>}
      </span>
      <span className="whitespace-nowrap tabular-nums text-slate-900">{valor}</span>
    </div>
  );
}

function ResumoFecho({ db, sessao }: { db: BaseDados; sessao: SessaoCaixa }) {
  const r = calcularResumo(db, sessao);
  const fechada = !!sessao.fechadaEm;
  return (
    <div>
      <div className="mb-3 space-y-0.5 text-sm text-slate-600">
        <p>
          Aberta em <strong>{dataHora(sessao.abertaEm)}</strong> por {nomeUtilizador(db, sessao.utilizadorId)}
        </p>
        <p>{fechada ? <>Fechada em <strong>{dataHora(sessao.fechadaEm!)}</strong></> : "Caixa ainda aberta (resumo provisório)"}</p>
      </div>
      <LinhaResumo rotulo="Fundo de caixa inicial" valor={kz(sessao.fundoInicial)} />
      <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Vendas e recebimentos por método</p>
      {r.vendas.length === 0 && <p className="py-1.5 text-sm text-slate-500">Sem vendas nesta sessão.</p>}
      {r.vendas.map((v) => (
        <LinhaResumo
          key={v.metodo}
          rotulo={v.metodo}
          valor={kz(v.valor)}
          nota={v.metodo === "Dinheiro" ? "Entra na gaveta" : "Meio eletrónico: não entra na gaveta"}
        />
      ))}
      {r.devolucoes.length > 0 && <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Devoluções</p>}
      {r.devolucoes.map((v) => (
        <LinhaResumo key={v.metodo} rotulo={`Devolução (${v.metodo})`} valor={kz(v.valor)} />
      ))}
      <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Outros movimentos de dinheiro</p>
      <LinhaResumo rotulo="Despesas pagas pela caixa" valor={kz(r.despesas)} />
      <LinhaResumo rotulo="Entradas manuais" valor={kz(r.entradas)} />
      <LinhaResumo rotulo="Saídas manuais" valor={kz(r.saidas)} />
      <LinhaResumo destaque rotulo="Saldo esperado na gaveta (só dinheiro)" valor={kz(r.esperado)} />
      {fechada && (
        <>
          <LinhaResumo rotulo="Valor contado" valor={kz(sessao.contado ?? 0)} />
          <LinhaResumo
            destaque
            rotulo="Diferença (contado − esperado)"
            valor={kz(sessao.diferenca ?? 0)}
            nota={sessao.obsFecho ? `Observações: ${sessao.obsFecho}` : undefined}
          />
        </>
      )}
    </div>
  );
}

export default function PaginaCaixa() {
  const { db, pode, abrirCaixa, fecharCaixa, movimentoManualCaixa } = useStore();
  const toast = useToast();
  const podeGerir = pode("caixa.gerir");
  const sessao = sessaoAberta(db);

  // abrir caixa
  const [abrir, setAbrir] = useState(false);
  const [fundo, setFundo] = useState("");
  const [erroAbrir, setErroAbrir] = useState("");

  // movimento manual
  const [manual, setManual] = useState<null | "entrada" | "saida">(null);
  const [valorManual, setValorManual] = useState("");
  const [descManual, setDescManual] = useState("");
  const [erroManual, setErroManual] = useState("");

  // fechar caixa
  const [fechar, setFechar] = useState(false);
  const [contado, setContado] = useState("");
  const [obs, setObs] = useState("");
  const [erroFechar, setErroFechar] = useState("");

  // resumo
  const [resumoId, setResumoId] = useState<string | null>(null);

  // filtros
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const [filtroUtilizador, setFiltroUtilizador] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("");
  const [filtroMetodo, setFiltroMetodo] = useState("");

  const movsSessao = sessao ? movimentosDaSessao(db, sessao.id) : [];
  const gaveta = sessao ? saldoGaveta(db, sessao.id) : 0;
  const totaisMetodo = totaisPorMetodo(movsSessao);
  const eletronico = arredondar(totaisMetodo.filter((t) => t.metodo !== "Dinheiro").reduce((s, t) => s + t.valor, 0));

  const lista = useMemo(
    () =>
      db.movCaixa
        .filter(
          (m) =>
            (!de || chaveDia(m.data) >= de) &&
            (!ate || chaveDia(m.data) <= ate) &&
            (!filtroUtilizador || m.utilizadorId === filtroUtilizador) &&
            (!filtroTipo || m.tipo === filtroTipo) &&
            (!filtroMetodo || m.metodo === filtroMetodo),
        )
        .sort((a, b) => b.data.localeCompare(a.data)),
    [db.movCaixa, de, ate, filtroUtilizador, filtroTipo, filtroMetodo],
  );
  const pag = usePaginacao(lista, 10);
  const totalFiltroDinheiro = arredondar(lista.filter((m) => m.metodo === "Dinheiro").reduce((s, m) => s + m.valor, 0));
  const totalFiltroEletronico = arredondar(lista.filter((m) => m.metodo !== "Dinheiro").reduce((s, m) => s + m.valor, 0));

  const historico = db.sessoes.filter((s) => s.fechadaEm).sort((a, b) => b.abertaEm.localeCompare(a.abertaEm));
  const sessaoResumo = resumoId ? db.sessoes.find((s) => s.id === resumoId) : undefined;

  const contadoNum = lerNumero(contado);
  const contadoValido = Number.isFinite(contadoNum) && contadoNum >= 0;
  const difPrevia = contadoValido ? arredondar(contadoNum - gaveta) : 0;

  const confirmarAbertura = async () => {
    const v = fundo.trim() === "" ? 0 : lerNumero(fundo);
    if (!Number.isFinite(v) || v < 0) return setErroAbrir("Introduza um fundo de caixa válido (zero ou superior).");
    const r = await abrirCaixa(v);
    if (!r.ok) return setErroAbrir(r.erro);
    toast.sucesso("Caixa aberta com sucesso.");
    setAbrir(false);
    setFundo("");
    setErroAbrir("");
  };

  const confirmarManual = async () => {
    if (!manual) return;
    const v = lerNumero(valorManual);
    if (!Number.isFinite(v) || v <= 0) return setErroManual("Introduza um valor superior a zero.");
    if (!descManual.trim()) return setErroManual("Indique a descrição do movimento.");
    const r = await movimentoManualCaixa(manual, v, descManual);
    if (!r.ok) return setErroManual(r.erro);
    toast.sucesso(manual === "entrada" ? "Entrada de dinheiro registada." : "Saída de dinheiro registada.");
    setManual(null);
    setValorManual("");
    setDescManual("");
    setErroManual("");
  };

  const confirmarFecho = async () => {
    if (!sessao) return;
    if (!contadoValido) return setErroFechar("Introduza o valor contado na gaveta.");
    const id = sessao.id;
    const r = await fecharCaixa(contadoNum, obs);
    if (!r.ok) return setErroFechar(r.erro);
    toast.sucesso(r.dados.diferenca === 0 ? "Caixa fechada sem diferenças." : `Caixa fechada com diferença de ${kz(r.dados.diferenca)}.`);
    setFechar(false);
    setContado("");
    setObs("");
    setErroFechar("");
    setResumoId(id);
  };

  const limparFiltros = () => {
    setDe("");
    setAte("");
    setFiltroUtilizador("");
    setFiltroTipo("");
    setFiltroMetodo("");
  };
  const temFiltros = !!(de || ate || filtroUtilizador || filtroTipo || filtroMetodo);

  return (
    <>
      <div className="nao-imprimir">
        <CabecalhoPagina
          titulo="Caixa e Movimentos"
          descricao="Controlo do dinheiro da operação diária: abertura, movimentos e fecho."
          acoes={
            sessao ? (
              <>
                <Botao variante="secundario" onClick={() => setManual("entrada")} disabled={!podeGerir}>
                  <ArrowDownCircle className="h-4 w-4" /> Entrada
                </Botao>
                <Botao variante="secundario" onClick={() => setManual("saida")} disabled={!podeGerir}>
                  <ArrowUpCircle className="h-4 w-4" /> Saída
                </Botao>
                <Botao variante="perigo" onClick={() => setFechar(true)} disabled={!podeGerir}>
                  <Lock className="h-4 w-4" /> Fechar caixa
                </Botao>
              </>
            ) : (
              <Botao onClick={() => setAbrir(true)} disabled={!podeGerir}>
                <Wallet className="h-4 w-4" /> Abrir caixa
              </Botao>
            )
          }
        />

        {!podeGerir && (
          <div className="mb-4">
            <Aviso tom="amarelo" titulo="Sem permissão para gerir a caixa">
              O seu perfil pode consultar os movimentos, mas não pode abrir, fechar nem registar movimentos manuais.
            </Aviso>
          </div>
        )}

        {/* Estado da caixa */}
        {sessao ? (
          <>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <Distintivo tom="verde">Caixa aberta</Distintivo>
              <span className="text-sm text-slate-600">
                desde {dataHora(sessao.abertaEm)} · responsável: {nomeUtilizador(db, sessao.utilizadorId)}
              </span>
            </div>
            <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Indicador rotulo="Dinheiro na gaveta" valor={kz(gaveta)} detalhe="Só dinheiro físico" icone={<Banknote className="h-5 w-5" />} />
              <Indicador rotulo="Fundo inicial" valor={kz(sessao.fundoInicial)} detalhe="Introduzido na abertura" icone={<Wallet className="h-5 w-5" />} tom="cinza" />
              <Indicador
                rotulo="Meios eletrónicos (sessão)"
                valor={kz(eletronico)}
                detalhe="Não entra na gaveta"
                icone={<CreditCard className="h-5 w-5" />}
                tom="azul"
              />
              <Indicador rotulo="Movimentos da sessão" valor={String(movsSessao.length)} detalhe="Registados desde a abertura" icone={<ArrowDownCircle className="h-5 w-5" />} tom="cinza" />
            </div>

            <Cartao className="mb-5">
              <CartaoCabecalho titulo="Totais por método de pagamento" descricao="Sessão atual. Dinheiro físico e meios eletrónicos são contabilizados em separado." />
              <div className="p-5">
                <Aviso tom="azul">
                  Transferências bancárias, Multicaixa e Multicaixa Express (QR e Referência) são pagamentos eletrónicos: <strong>nunca são somados ao dinheiro da gaveta</strong>. O saldo esperado no fecho considera apenas dinheiro.
                </Aviso>
                <Tabela className="mt-3">
                  <TCabecalho>
                    <tr>
                      <TH>Método</TH>
                      <TH>Tipo</TH>
                      <TH direita>Total da sessão</TH>
                    </tr>
                  </TCabecalho>
                  <TCorpo>
                    {totaisMetodo.length === 0 && (
                      <TR>
                        <TD colSpan={3} className="text-center text-slate-500">
                          Ainda não há movimentos de venda nesta sessão.
                        </TD>
                      </TR>
                    )}
                    {totaisMetodo.map((t) => (
                      <TR key={t.metodo}>
                        <TD>{t.metodo}</TD>
                        <TD>{t.metodo === "Dinheiro" ? <Distintivo tom="verde">Dinheiro físico</Distintivo> : <Distintivo tom="azul">Eletrónico</Distintivo>}</TD>
                        <TD direita>
                          <Valor v={t.valor} />
                        </TD>
                      </TR>
                    ))}
                  </TCorpo>
                </Tabela>
                <p className="mt-2 text-xs text-slate-500">O total em dinheiro exclui o fundo inicial; este é contado à parte na gaveta ({kz(sessao.fundoInicial)}).</p>
              </div>
            </Cartao>
          </>
        ) : (
          <Cartao className="mb-5">
            <EstadoVazio
              icone={<Lock className="h-6 w-6" aria-hidden />}
              titulo="A caixa está fechada"
              descricao="Abra a caixa e introduza o fundo inicial para poder registar vendas, recebimentos e despesas pagas em dinheiro."
              acao={
                <Botao onClick={() => setAbrir(true)} disabled={!podeGerir}>
                  <Wallet className="h-4 w-4" /> Abrir caixa
                </Botao>
              }
            />
          </Cartao>
        )}

        {/* Movimentos */}
        <Cartao className="mb-5">
          <CartaoCabecalho titulo="Movimentos de caixa" descricao="Filtre por data, utilizador, tipo e método." />
          <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-2 lg:grid-cols-5">
            <Entrada type="date" aria-label="Data inicial" value={de} onChange={(e) => setDe(e.target.value)} />
            <Entrada type="date" aria-label="Data final" value={ate} onChange={(e) => setAte(e.target.value)} />
            <Seleccao aria-label="Filtrar por utilizador" value={filtroUtilizador} onChange={(e) => setFiltroUtilizador(e.target.value)}>
              <option value="">Todos os utilizadores</option>
              {db.utilizadores.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nome}
                </option>
              ))}
            </Seleccao>
            <Seleccao aria-label="Filtrar por tipo" value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value)}>
              <option value="">Todos os tipos</option>
              {TIPOS.map((t) => (
                <option key={t} value={t}>
                  {NOMES_TIPO[t]}
                </option>
              ))}
            </Seleccao>
            <Seleccao aria-label="Filtrar por método" value={filtroMetodo} onChange={(e) => setFiltroMetodo(e.target.value)}>
              <option value="">Todos os métodos</option>
              {METODOS_PAGAMENTO.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Seleccao>
          </div>
          {lista.length === 0 ? (
            <EstadoVazio
              titulo="Sem movimentos para mostrar"
              descricao={temFiltros ? "Nenhum movimento corresponde aos filtros escolhidos." : "Os movimentos aparecem aqui assim que forem registados."}
              acao={temFiltros ? <Botao variante="secundario" onClick={limparFiltros}>Limpar filtros</Botao> : undefined}
            />
          ) : (
            <>
              <Tabela>
                <TCabecalho>
                  <tr>
                    <TH>Data e hora</TH>
                    <TH>Tipo</TH>
                    <TH>Descrição</TH>
                    <TH>Método</TH>
                    <TH>Utilizador</TH>
                    <TH direita>Valor</TH>
                  </tr>
                </TCabecalho>
                <TCorpo>
                  {pag.visiveis.map((m) => (
                    <TR key={m.id}>
                      <TD className="whitespace-nowrap">{dataHora(m.data)}</TD>
                      <TD>{NOMES_TIPO[m.tipo]}</TD>
                      <TD>{m.descricao}</TD>
                      <TD>
                        <Metodo metodo={m.metodo} />
                      </TD>
                      <TD>{nomeUtilizador(db, m.utilizadorId)}</TD>
                      <TD direita>
                        <Valor v={m.valor} />
                      </TD>
                    </TR>
                  ))}
                </TCorpo>
              </Tabela>
              <div className="flex flex-wrap gap-x-6 gap-y-1 border-t border-slate-100 px-4 py-3 text-sm text-slate-600">
                <span>
                  Dinheiro (filtro): <strong className="text-slate-900">{kz(totalFiltroDinheiro)}</strong>
                </span>
                <span>
                  Eletrónico (filtro): <strong className="text-slate-900">{kz(totalFiltroEletronico)}</strong>
                </span>
              </div>
              <Paginacao pagina={pag.pagina} total={pag.total} setPagina={pag.setPagina} quantidade={pag.quantidade} porPagina={pag.porPagina} />
            </>
          )}
        </Cartao>

        {/* Histórico de sessões */}
        <Cartao>
          <CartaoCabecalho titulo="Histórico de caixas fechadas" descricao="Consulte o resumo de fecho de cada dia." />
          {historico.length === 0 ? (
            <EstadoVazio titulo="Ainda não há caixas fechadas" descricao="Quando fechar a caixa, o resumo fica guardado aqui." />
          ) : (
            <Tabela>
              <TCabecalho>
                <tr>
                  <TH>Abertura</TH>
                  <TH>Fecho</TH>
                  <TH>Responsável</TH>
                  <TH direita>Esperado</TH>
                  <TH direita>Contado</TH>
                  <TH direita>Diferença</TH>
                  <TH>
                    <span className="sr-only">Ações</span>
                  </TH>
                </tr>
              </TCabecalho>
              <TCorpo>
                {historico.map((s) => (
                  <TR key={s.id}>
                    <TD className="whitespace-nowrap">{dataHora(s.abertaEm)}</TD>
                    <TD className="whitespace-nowrap">{s.fechadaEm ? dataHora(s.fechadaEm) : "—"}</TD>
                    <TD>{nomeUtilizador(db, s.utilizadorId)}</TD>
                    <TD direita>{kz(s.esperado ?? 0)}</TD>
                    <TD direita>{kz(s.contado ?? 0)}</TD>
                    <TD direita>
                      <Distintivo tom={(s.diferenca ?? 0) === 0 ? "verde" : (s.diferenca ?? 0) < 0 ? "vermelho" : "amarelo"}>{kz(s.diferenca ?? 0)}</Distintivo>
                    </TD>
                    <TD>
                      <Botao tamanho="sm" variante="secundario" onClick={() => setResumoId(s.id)}>
                        <Eye className="h-3.5 w-3.5" /> Ver resumo
                      </Botao>
                    </TD>
                  </TR>
                ))}
              </TCorpo>
            </Tabela>
          )}
        </Cartao>

        {/* Modais */}
        <Modal
          aberto={abrir}
          aoFechar={() => setAbrir(false)}
          titulo="Abrir caixa"
          descricao="Introduza o dinheiro que está na gaveta no início do dia."
          largura="sm"
          rodape={
            <>
              <Botao variante="secundario" onClick={() => setAbrir(false)}>
                Cancelar
              </Botao>
              <Botao onClick={confirmarAbertura}>Abrir caixa</Botao>
            </>
          }
        >
          <Campo rotulo="Fundo de caixa inicial (Kz)" obrigatorio erro={erroAbrir}>
            {(p) => <Entrada {...p} inputMode="decimal" placeholder="Ex.: 50 000" value={fundo} onChange={(e) => setFundo(e.target.value)} onKeyDown={(e) => e.key === "Enter" && confirmarAbertura()} />}
          </Campo>
        </Modal>

        <Modal
          aberto={manual !== null}
          aoFechar={() => setManual(null)}
          titulo={manual === "entrada" ? "Entrada manual de dinheiro" : "Saída manual de dinheiro"}
          descricao="Movimento autorizado de dinheiro físico, fora de vendas e despesas."
          rodape={
            <>
              <Botao variante="secundario" onClick={() => setManual(null)}>
                Cancelar
              </Botao>
              <Botao variante={manual === "saida" ? "perigo" : "primario"} onClick={confirmarManual}>
                Registar {manual === "entrada" ? "entrada" : "saída"}
              </Botao>
            </>
          }
        >
          <div className="space-y-3">
            <Campo rotulo="Valor (Kz)" obrigatorio>
              {(p) => <Entrada {...p} inputMode="decimal" value={valorManual} onChange={(e) => setValorManual(e.target.value)} />}
            </Campo>
            <Campo rotulo="Descrição" obrigatorio ajuda="Ex.: reforço de troco, levantamento para depósito bancário.">
              {(p) => <Entrada {...p} value={descManual} onChange={(e) => setDescManual(e.target.value)} />}
            </Campo>
            {manual === "saida" && <p className="text-xs text-slate-500">Disponível na gaveta: {kz(gaveta)}</p>}
            {erroManual && <Aviso tom="vermelho">{erroManual}</Aviso>}
          </div>
        </Modal>

        <Modal
          aberto={fechar}
          aoFechar={() => setFechar(false)}
          titulo="Fechar caixa"
          descricao="Conte o dinheiro da gaveta e introduza o valor para comparar com o saldo esperado."
          rodape={
            <>
              <Botao variante="secundario" onClick={() => setFechar(false)}>
                Cancelar
              </Botao>
              <Botao variante="perigo" onClick={confirmarFecho}>
                Confirmar fecho
              </Botao>
            </>
          }
        >
          <div className="space-y-3">
            <div className="rounded-lg bg-slate-50 p-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Saldo esperado (só dinheiro)</span>
                <strong className="tabular-nums">{kz(gaveta)}</strong>
              </div>
              <p className="mt-1 text-xs text-slate-500">Pagamentos eletrónicos ({kz(eletronico)}) não entram neste valor.</p>
            </div>
            <Campo rotulo="Valor contado na gaveta (Kz)" obrigatorio>
              {(p) => <Entrada {...p} inputMode="decimal" value={contado} onChange={(e) => setContado(e.target.value)} />}
            </Campo>
            {contadoValido && (
              <div
                className={`rounded-lg border p-3 text-sm ${difPrevia === 0 ? "border-green-200 bg-green-50 text-green-900" : difPrevia < 0 ? "border-red-200 bg-red-50 text-red-900" : "border-amber-200 bg-amber-50 text-amber-900"}`}
                aria-live="polite"
              >
                <div className="flex justify-between">
                  <span>Diferença</span>
                  <strong className="tabular-nums">{kz(difPrevia)}</strong>
                </div>
                <p className="mt-0.5 text-xs">{difPrevia === 0 ? "A gaveta está certa." : difPrevia < 0 ? "Falta dinheiro na gaveta." : "Há dinheiro a mais na gaveta."}</p>
              </div>
            )}
            <Campo rotulo="Observações" ajuda="Opcional. Explique diferenças, se existirem.">
              {(p) => <AreaTexto {...p} value={obs} onChange={(e) => setObs(e.target.value)} />}
            </Campo>
            {erroFechar && <Aviso tom="vermelho">{erroFechar}</Aviso>}
          </div>
        </Modal>

        <Modal
          aberto={!!sessaoResumo}
          aoFechar={() => setResumoId(null)}
          titulo="Resumo de fecho de caixa"
          largura="md"
          rodape={
            <>
              <Botao variante="secundario" onClick={() => setResumoId(null)}>
                Fechar
              </Botao>
              <Botao onClick={() => window.print()}>
                <Printer className="h-4 w-4" /> Imprimir resumo
              </Botao>
            </>
          }
        >
          {sessaoResumo && <ResumoFecho db={db} sessao={sessaoResumo} />}
        </Modal>
      </div>

      {/* Versão de impressão do resumo (visível apenas ao imprimir) */}
      {sessaoResumo && (
        <div className="so-impressao area-impressao mx-auto max-w-md p-4 text-black">
          <h1 className="text-lg font-bold">{db.config.nomeComercial}</h1>
          <p className="text-xs">
            {db.config.razaoSocial} · NIF {db.config.nif}
          </p>
          <h2 className="mb-2 mt-3 text-base font-semibold">Resumo de fecho de caixa — {dataCurta(sessaoResumo.abertaEm)}</h2>
          <ResumoFecho db={db} sessao={sessaoResumo} />
          <p className="mt-4 text-xs">Documento interno, sem validade fiscal.</p>
        </div>
      )}
    </>
  );
}
