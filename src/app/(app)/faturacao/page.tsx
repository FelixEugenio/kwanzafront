"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Ban, Eye, FileText, HandCoins, Printer, Receipt } from "lucide-react";
import { useStore } from "@/store/StoreProvider";
import { useToast } from "@/components/ui/Toast";
import {
  Aviso,
  AreaTexto,
  Botao,
  Campo,
  Cartao,
  CabecalhoPagina,
  CampoPesquisa,
  Distintivo,
  Entrada,
  EstadoVazio,
  Modal,
  Paginacao,
  Seleccao,
  Tabela,
  TCabecalho,
  TCorpo,
  TD,
  TH,
  TR,
  usePaginacao,
} from "@/components/ui";
import { CobrancaExpressModal } from "@/components/pos/CobrancaExpressModal";
import { abrirImpressao } from "@/components/documentos/DocumentoImpressao";
import { contaComoVenda, metodoDocumento, NOMES_TIPO_DOCUMENTO, totaisLinhas, totalLinha } from "@/lib/calc";
import { ehExpress, METODOS_PAGAMENTO } from "@/lib/constants";
import { chaveDia, dataHora, kz, normalizar, numero } from "@/lib/format";
import { useParametroUrl } from "@/lib/hooks";
import { nomeCliente, nomeUtilizador, sessaoAberta } from "@/lib/selectors";
import type { Documento, EstadoDocumento, MetodoPagamento, Pagamento, TipoDocumento } from "@/lib/types";
import type { CanalExpress } from "@/services/multicaixa";

const TIPOS: TipoDocumento[] = ["fatura", "fatura-recibo", "recibo", "nota-credito"];
const ESTADOS: EstadoDocumento[] = ["Paga", "Pendente", "Anulada"];

const tomEstado = (e: EstadoDocumento) => (e === "Paga" ? "verde" : e === "Pendente" ? "amarelo" : "vermelho");

export default function PaginaFaturacao() {
  const { db, pode } = useStore();
  const qInicial = useParametroUrl("q");
  const [busca, setBusca] = useState(qInicial);
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const [cliente, setCliente] = useState("");
  const [tipo, setTipo] = useState<"" | TipoDocumento>("");
  const [estado, setEstado] = useState<"" | EstadoDocumento>("");
  const [detalheId, setDetalheId] = useState<string | null>(null);

  const filtrados = useMemo(() => {
    const t = normalizar(busca.trim());
    return db.documentos
      .filter((d) => {
        if (de && chaveDia(d.data) < de) return false;
        if (ate && chaveDia(d.data) > ate) return false;
        if (cliente === "ocasional" && d.clienteId) return false;
        if (cliente && cliente !== "ocasional" && d.clienteId !== cliente) return false;
        if (tipo && d.tipo !== tipo) return false;
        if (estado && d.estado !== estado) return false;
        if (t) {
          const cli = db.clientes.find((c) => c.id === d.clienteId);
          const alvo = normalizar(`${d.numero} ${cli?.nome ?? "cliente ocasional"} ${cli?.nif ?? ""} ${nomeUtilizador(db, d.utilizadorId)}`);
          if (!alvo.includes(t)) return false;
        }
        return true;
      })
      .sort((a, b) => b.data.localeCompare(a.data));
  }, [db, busca, de, ate, cliente, tipo, estado]);

  const pag = usePaginacao(filtrados, 10);
  const { setPagina } = pag;
  useEffect(() => setPagina(1), [busca, de, ate, cliente, tipo, estado, setPagina]);

  const totalVendas = filtrados.filter(contaComoVenda).reduce((s, d) => s + d.total, 0);
  const temFiltros = !!(busca || de || ate || cliente || tipo || estado);
  const detalhe = detalheId ? db.documentos.find((d) => d.id === detalheId) : undefined;

  const limpar = () => {
    setBusca("");
    setDe("");
    setAte("");
    setCliente("");
    setTipo("");
    setEstado("");
  };

  return (
    <div>
      <CabecalhoPagina
        titulo="Faturação"
        descricao="Documentos de venda emitidos: faturas, faturas-recibo, recibos e notas de crédito."
        acoes={
          <Link href="/pos" className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800">
            <Receipt className="h-4 w-4" /> Nova venda
          </Link>
        }
      />

      <div className="mb-4">
        <Aviso tom="amarelo" titulo="Documentos sem validade fiscal">
          Os documentos desta versão não são documentos fiscais certificados e não têm validade legal. A certificação e a comunicação fiscal dependem de uma integração que ainda não foi implementada nem verificada.
        </Aviso>
      </div>

      <Cartao>
        <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="sm:col-span-2">
            <Campo rotulo="Pesquisar">{({ id }) => <div id={id}><CampoPesquisa valor={busca} aoMudar={setBusca} placeholder="Número, cliente, NIF ou utilizador…" rotulo="Pesquisar documentos" /></div>}</Campo>
          </div>
          <Campo rotulo="De">{(p) => <Entrada type="date" value={de} onChange={(e) => setDe(e.target.value)} {...p} />}</Campo>
          <Campo rotulo="Até">{(p) => <Entrada type="date" value={ate} onChange={(e) => setAte(e.target.value)} {...p} />}</Campo>
          <Campo rotulo="Cliente">
            {(p) => (
              <Seleccao value={cliente} onChange={(e) => setCliente(e.target.value)} {...p}>
                <option value="">Todos</option>
                <option value="ocasional">Cliente ocasional</option>
                {db.clientes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </Seleccao>
            )}
          </Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="Tipo">
              {(p) => (
                <Seleccao value={tipo} onChange={(e) => setTipo(e.target.value as "" | TipoDocumento)} {...p}>
                  <option value="">Todos</option>
                  {TIPOS.map((t) => (
                    <option key={t} value={t}>
                      {NOMES_TIPO_DOCUMENTO[t]}
                    </option>
                  ))}
                </Seleccao>
              )}
            </Campo>
            <Campo rotulo="Estado">
              {(p) => (
                <Seleccao value={estado} onChange={(e) => setEstado(e.target.value as "" | EstadoDocumento)} {...p}>
                  <option value="">Todos</option>
                  {ESTADOS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Seleccao>
              )}
            </Campo>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm text-slate-600">
          <span>
            {filtrados.length} documento(s) · vendas válidas: <strong className="text-slate-900">{kz(totalVendas)}</strong>
          </span>
          {temFiltros && (
            <Botao tamanho="sm" variante="fantasma" onClick={limpar}>
              Limpar filtros
            </Botao>
          )}
        </div>

        {filtrados.length === 0 ? (
          <EstadoVazio
            icone={<FileText className="h-6 w-6" aria-hidden />}
            titulo={temFiltros ? "Nenhum documento corresponde aos filtros" : "Ainda não há documentos"}
            descricao={temFiltros ? "Altere ou limpe os filtros para ver mais resultados." : "As vendas feitas no Ponto de Venda aparecem aqui."}
            acao={temFiltros ? <Botao onClick={limpar}>Limpar filtros</Botao> : undefined}
          />
        ) : (
          <>
            <Tabela>
              <TCabecalho>
                <tr>
                  <TH>Número</TH>
                  <TH>Data e hora</TH>
                  <TH>Cliente</TH>
                  <TH>NIF</TH>
                  <TH direita>Total</TH>
                  <TH>Método</TH>
                  <TH>Estado</TH>
                  <TH>Utilizador</TH>
                  <TH>
                    <span className="sr-only">Ações</span>
                  </TH>
                </tr>
              </TCabecalho>
              <TCorpo>
                {pag.visiveis.map((d) => {
                  const cli = db.clientes.find((c) => c.id === d.clienteId);
                  return (
                    <TR key={d.id} aoClicar={() => setDetalheId(d.id)}>
                      <TD className="whitespace-nowrap font-medium">
                        {d.numero}
                        <span className="block text-xs font-normal text-slate-500">{NOMES_TIPO_DOCUMENTO[d.tipo]}</span>
                      </TD>
                      <TD className="whitespace-nowrap">{dataHora(d.data)}</TD>
                      <TD>{nomeCliente(db, d.clienteId)}</TD>
                      <TD>{cli?.nif || "—"}</TD>
                      <TD direita className="whitespace-nowrap font-semibold">
                        {d.tipo === "nota-credito" ? kz(-d.total) : kz(d.total)}
                      </TD>
                      <TD className="whitespace-nowrap">{metodoDocumento(d.pagamentos)}</TD>
                      <TD>
                        <Distintivo tom={tomEstado(d.estado)}>{d.estado}</Distintivo>
                      </TD>
                      <TD>{nomeUtilizador(db, d.utilizadorId)}</TD>
                      <TD>
                        <Botao
                          tamanho="sm"
                          variante="secundario"
                          aria-label={`Ver detalhes de ${d.numero}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setDetalheId(d.id);
                          }}
                        >
                          <Eye className="h-3.5 w-3.5" /> Ver
                        </Botao>
                      </TD>
                    </TR>
                  );
                })}
              </TCorpo>
            </Tabela>
            <Paginacao {...pag} />
          </>
        )}
      </Cartao>

      {detalhe && <DetalheDocumento doc={detalhe} aoFechar={() => setDetalheId(null)} podeAnular={pode("vendas.cancelar")} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
function DetalheDocumento({ doc, aoFechar, podeAnular }: { doc: Documento; aoFechar: () => void; podeAnular: boolean }) {
  const { db } = useStore();
  const [recibo, setRecibo] = useState(false);
  const [anular, setAnular] = useState(false);
  const cli = db.clientes.find((c) => c.id === doc.clienteId);
  const origem = doc.referenciaId ? db.documentos.find((d) => d.id === doc.referenciaId) : undefined;
  const tot = useMemo(() => totaisLinhas(doc.linhas), [doc.linhas]);
  const temLinhas = doc.linhas.length > 0;
  const anulavel = (doc.tipo === "fatura" || doc.tipo === "fatura-recibo") && doc.estado !== "Anulada";

  return (
    <>
      <Modal
        aberto={!recibo && !anular}
        aoFechar={aoFechar}
        titulo={`${NOMES_TIPO_DOCUMENTO[doc.tipo]} ${doc.numero}`}
        descricao={dataHora(doc.data)}
        largura="xl"
        rodape={
          <>
            <Botao variante="secundario" onClick={() => abrirImpressao(doc.id, "a4")}>
              <Printer className="h-4 w-4" /> Imprimir A4
            </Botao>
            <Botao variante="secundario" onClick={() => abrirImpressao(doc.id, "termico")}>
              <Printer className="h-4 w-4" /> Recibo térmico
            </Botao>
            {doc.tipo === "fatura" && doc.estado === "Pendente" && (
              <Botao onClick={() => setRecibo(true)}>
                <HandCoins className="h-4 w-4" /> Registar pagamento
              </Botao>
            )}
            {anulavel && (
              <Botao
                variante="perigo"
                disabled={!podeAnular}
                title={podeAnular ? undefined : "O seu perfil não tem permissão para cancelar vendas"}
                onClick={() => setAnular(true)}
              >
                <Ban className="h-4 w-4" /> Anular com nota de crédito
              </Botao>
            )}
            <Botao variante="secundario" onClick={aoFechar}>
              Fechar
            </Botao>
          </>
        }
      >
        <div className="space-y-5">
          <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <Info rotulo="Cliente" valor={nomeCliente(db, doc.clienteId)} sub={cli?.nif ? `NIF ${cli.nif}` : undefined} />
            <Info rotulo="Utilizador" valor={nomeUtilizador(db, doc.utilizadorId)} />
            <Info rotulo="Método" valor={metodoDocumento(doc.pagamentos)} />
            <div>
              <dt className="text-xs text-slate-500">Estado</dt>
              <dd>
                <Distintivo tom={tomEstado(doc.estado)}>{doc.estado}</Distintivo>
              </dd>
            </div>
            {origem && <Info rotulo="Documento de origem" valor={origem.numero} />}
            {doc.motivo && <Info rotulo="Motivo" valor={doc.motivo} />}
          </dl>

          {doc.tipo === "nota-credito" && (
            <Aviso tom="azul">Nota de crédito: sujeita a permissões, sem validade fiscal.</Aviso>
          )}
          {anulavel && !podeAnular && (
            <Aviso tom="amarelo">A anulação com nota de crédito está sujeita a permissões. O perfil atual não tem a permissão «Cancelar vendas».</Aviso>
          )}

          {temLinhas ? (
            <Tabela>
              <TCabecalho>
                <tr>
                  <TH>Produto</TH>
                  <TH direita>Qtd.</TH>
                  <TH direita>Preço unit.</TH>
                  <TH direita>Desconto</TH>
                  <TH direita>Taxa</TH>
                  <TH direita>Total</TH>
                </tr>
              </TCabecalho>
              <TCorpo>
                {doc.linhas.map((l, i) => (
                  <TR key={`${l.produtoId}-${i}`}>
                    <TD>
                      {l.nome}
                      <span className="block text-xs text-slate-500">{l.codigo}</span>
                    </TD>
                    <TD direita>{numero(l.qtd, l.qtd % 1 === 0 ? 0 : 2)}</TD>
                    <TD direita>{kz(l.preco)}</TD>
                    <TD direita>{l.desconto > 0 ? kz(l.desconto) : "—"}</TD>
                    <TD direita>{l.taxaPct === 0 ? "Isento" : `${numero(l.taxaPct, 0)}%`}</TD>
                    <TD direita className="font-medium">
                      {kz(totalLinha(l))}
                    </TD>
                  </TR>
                ))}
              </TCorpo>
            </Tabela>
          ) : (
            <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
              Este documento não tem linhas de produtos
              {doc.tipo === "recibo" ? `: comprova o pagamento da fatura ${origem?.numero ?? ""}.` : "."}
            </p>
          )}

          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-semibold">Pagamentos</h3>
              {doc.pagamentos.length === 0 ? (
                <p className="text-sm text-slate-500">{doc.estado === "Pendente" ? "Por receber (venda a prazo)." : "Sem pagamentos registados."}</p>
              ) : (
                <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 text-sm">
                  {doc.pagamentos.map((p, i) => (
                    <li key={i} className="px-3 py-2">
                      <div className="flex justify-between gap-3">
                        <span>{p.metodo}</span>
                        <span className="font-semibold tabular-nums">{kz(p.valor)}</span>
                      </div>
                      {(p.entidade || p.referencia) && (
                        <p className="text-xs text-slate-500">
                          Entidade {p.entidade ?? "—"} · Referência {p.referencia ?? "—"}
                          {p.origemGateway === "simulado" && " · simulação, sem valor real"}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {doc.pagamentos.length === 1 && doc.pagamentos[0].metodo === "Dinheiro" && doc.recebido > 0 && (
                <p className="mt-2 text-sm text-slate-600">
                  Recebido: <strong>{kz(doc.recebido)}</strong> · Troco: <strong>{kz(doc.troco)}</strong>
                </p>
              )}
            </div>

            <div>
              <h3 className="mb-2 text-sm font-semibold">Totais</h3>
              <div className="space-y-1 rounded-lg border border-slate-200 p-3 text-sm">
                {temLinhas && <Linha a="Subtotal" b={kz(tot.subtotal)} />}
                {temLinhas && tot.desconto > 0 && <Linha a="Descontos" b={`-${kz(tot.desconto)}`} />}
                {temLinhas && <Linha a="Total sem imposto" b={kz(tot.incidencia)} />}
                {temLinhas && <Linha a="Imposto incluído" b={kz(tot.imposto)} />}
                <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold">
                  <span>{doc.tipo === "nota-credito" ? "Valor creditado" : "Total"}</span>
                  <span className="tabular-nums">{kz(doc.total)}</span>
                </div>
              </div>
            </div>
          </div>

          {temLinhas && tot.resumoImpostos.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-semibold">Resumo de impostos por taxa</h3>
              <Tabela>
                <TCabecalho>
                  <tr>
                    <TH>Taxa</TH>
                    <TH direita>Incidência</TH>
                    <TH direita>Imposto</TH>
                    <TH direita>Total</TH>
                  </tr>
                </TCabecalho>
                <TCorpo>
                  {tot.resumoImpostos.map((r) => (
                    <TR key={r.taxaPct}>
                      <TD>{r.taxaPct === 0 ? "Isento (0%)" : `${numero(r.taxaPct, r.taxaPct % 1 === 0 ? 0 : 2)}%`}</TD>
                      <TD direita>{kz(r.incidencia)}</TD>
                      <TD direita>{kz(r.imposto)}</TD>
                      <TD direita>{kz(r.total)}</TD>
                    </TR>
                  ))}
                </TCorpo>
              </Tabela>
              <p className="mt-1 text-xs text-slate-500">Configure as taxas conforme a legislação aplicável.</p>
            </div>
          )}
        </div>
      </Modal>

      {recibo && (
        <ReciboModal
          fatura={doc}
          aoFechar={() => setRecibo(false)}
          aoConcluir={() => {
            setRecibo(false);
            aoFechar();
          }}
        />
      )}
      {anular && (
        <AnularModal
          doc={doc}
          aoFechar={() => setAnular(false)}
          aoConcluir={() => {
            setAnular(false);
            aoFechar();
          }}
        />
      )}
    </>
  );
}

function Info({ rotulo, valor, sub }: { rotulo: string; valor: string; sub?: string }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{rotulo}</dt>
      <dd className="font-medium text-slate-900">{valor}</dd>
      {sub && <dd className="text-xs text-slate-500">{sub}</dd>}
    </div>
  );
}

function Linha({ a, b }: { a: string; b: string }) {
  return (
    <div className="flex justify-between text-slate-600">
      <span>{a}</span>
      <span className="tabular-nums">{b}</span>
    </div>
  );
}

/* ------------------------- Registar pagamento (recibo) ------------------------- */
function ReciboModal({ fatura, aoFechar, aoConcluir }: { fatura: Documento; aoFechar: () => void; aoConcluir: () => void }) {
  const store = useStore();
  const { db } = store;
  const toast = useToast();
  const [metodo, setMetodo] = useState<MetodoPagamento>("Dinheiro");
  const [conf, setConf] = useState<Pagamento | null>(null);
  const [express, setExpress] = useState<CanalExpress | null>(null);
  const sessao = sessaoAberta(db);
  const expressAtivo = db.config.multicaixaModo !== "desativado";
  const precisaCobranca = ehExpress(metodo);
  const confValida = !!conf && conf.metodo === metodo && Math.abs(conf.valor - fatura.total) < 0.01;

  const registar = async () => {
    const pagamentos: Pagamento[] = precisaCobranca && conf ? [conf] : [{ metodo, valor: fatura.total }];
    const r = await store.registarRecibo(fatura.id, pagamentos);
    if (!r.ok) return toast.erro(r.erro);
    toast.sucesso(`Recibo ${r.dados.numero} emitido. A fatura ficou paga.`);
    aoConcluir();
  };

  return (
    <>
      <Modal
        aberto={express === null}
        aoFechar={aoFechar}
        titulo="Registar pagamento da fatura"
        descricao={`${fatura.numero} · ${nomeCliente(db, fatura.clienteId)}`}
        largura="sm"
        rodape={
          <>
            <Botao variante="secundario" onClick={aoFechar}>
              Voltar
            </Botao>
            <Botao onClick={registar} disabled={!sessao || (precisaCobranca && !confValida)}>
              Registar recibo
            </Botao>
          </>
        }
      >
        <div className="space-y-4">
          {!sessao && (
            <Aviso tom="amarelo" titulo="A caixa está fechada">
              Abra a caixa para registar recebimentos.{" "}
              <Link href="/caixa" className="font-semibold underline">
                Ir para a Caixa
              </Link>
            </Aviso>
          )}
          <div className="rounded-xl bg-brand-50 p-3 text-center">
            <p className="text-xs text-brand-700">Valor a receber (total da fatura)</p>
            <p className="text-2xl font-bold tabular-nums text-brand-900">{kz(fatura.total)}</p>
          </div>
          <Campo rotulo="Método de pagamento">
            {(p) => (
              <Seleccao
                value={metodo}
                onChange={(e) => {
                  setMetodo(e.target.value as MetodoPagamento);
                  setConf(null);
                }}
                {...p}
              >
                {METODOS_PAGAMENTO.filter((m) => expressAtivo || !ehExpress(m)).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Seleccao>
            )}
          </Campo>
          {precisaCobranca &&
            (confValida ? (
              <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">Pagamento confirmado{conf?.origemGateway === "simulado" ? " (simulação)" : ""}.</p>
            ) : (
              <Botao className="w-full" variante="secundario" onClick={() => setExpress(metodo === "Multicaixa Express (QR)" ? "qr" : "referencia")}>
                Gerar cobrança {metodo === "Multicaixa Express (QR)" ? "QR" : "por referência"}
              </Botao>
            ))}
          <p className="text-xs text-slate-500">O pagamento tem de cobrir o valor total da fatura.</p>
        </div>
      </Modal>
      <CobrancaExpressModal
        aberto={express !== null}
        canal={express ?? "qr"}
        valor={fatura.total}
        descricao={`Fatura ${fatura.numero}`}
        aoConfirmar={(p) => {
          setConf(p);
          setExpress(null);
        }}
        aoFechar={() => setExpress(null)}
      />
    </>
  );
}

/* ------------------------- Anular (nota de crédito) ------------------------- */
function AnularModal({ doc, aoFechar, aoConcluir }: { doc: Documento; aoFechar: () => void; aoConcluir: () => void }) {
  const store = useStore();
  const toast = useToast();
  const [motivo, setMotivo] = useState("");
  const [tocado, setTocado] = useState(false);
  const erro = tocado && !motivo.trim() ? "Indique o motivo da anulação." : undefined;

  const confirmar = async () => {
    setTocado(true);
    if (!motivo.trim()) return;
    const r = await store.anularDocumento(doc.id, motivo);
    if (!r.ok) return toast.erro(r.erro);
    toast.sucesso(`Documento anulado. Nota de crédito ${r.dados.numero} emitida.`);
    aoConcluir();
  };

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo="Anular documento"
      descricao={`${NOMES_TIPO_DOCUMENTO[doc.tipo]} ${doc.numero}`}
      largura="sm"
      rodape={
        <>
          <Botao variante="secundario" onClick={aoFechar}>
            Voltar
          </Botao>
          <Botao variante="perigo" onClick={confirmar}>
            Emitir nota de crédito e anular
          </Botao>
        </>
      }
    >
      <div className="space-y-3">
        <Aviso tom="amarelo" titulo="Ação irreversível">
          O documento ficará anulado, o stock dos produtos será reposto e, se já foi pago, o valor sai da caixa. Sujeito a permissões.
        </Aviso>
        <Campo rotulo="Motivo da anulação" obrigatorio erro={erro}>
          {(p) => <AreaTexto value={motivo} onChange={(e) => setMotivo(e.target.value)} onBlur={() => setTocado(true)} placeholder="Ex.: devolução de mercadoria pelo cliente" {...p} />}
        </Campo>
      </div>
    </Modal>
  );
}
