"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Eye, PackageCheck, Pencil, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useStore } from "@/store/StoreProvider";
import {
  Aviso,
  Botao,
  CabecalhoPagina,
  Campo,
  CampoPesquisa,
  Cartao,
  ConfirmarAcao,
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
import { useToast } from "@/components/ui/Toast";
import { useParametroUrl } from "@/lib/hooks";
import { dataCurta, hojeChave, kz, normalizar } from "@/lib/format";
import { totaisCompra } from "@/lib/calc";
import { lerNumero } from "@/lib/csv";
import { nomeFornecedor, nomeProduto } from "@/lib/selectors";
import type { BaseDados, Compra, EstadoCompra } from "@/lib/types";

const NOMES_ESTADO: Record<EstadoCompra, string> = { rascunho: "Rascunho", pendente: "Pendente", recebida: "Recebida" };
const TOM_ESTADO = { rascunho: "cinza", pendente: "amarelo", recebida: "verde" } as const;

interface LinhaForm {
  produtoId: string;
  qtd: string;
  custo: string;
}

function numeroOuZero(t: string): number {
  const n = lerNumero(t);
  return Number.isFinite(n) ? n : 0;
}

export default function PaginaCompras() {
  const { db, receberCompra } = useStore();
  const toast = useToast();
  const inicial = useParametroUrl("q");
  const [busca, setBusca] = useState(inicial);
  const [fornecedor, setFornecedor] = useState("");
  const [estado, setEstado] = useState("");
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const [edicao, setEdicao] = useState<Compra | "nova" | null>(null);
  const [detalheId, setDetalheId] = useState<string | null>(null);
  const [aReceber, setAReceber] = useState<Compra | null>(null);

  const filtradas = useMemo(() => {
    const t = normalizar(busca.trim());
    return db.compras
      .filter((c) => {
        if (fornecedor && c.fornecedorId !== fornecedor) return false;
        if (estado && c.estado !== estado) return false;
        if (de && c.data < de) return false;
        if (ate && c.data > ate) return false;
        if (t) {
          const alvo = normalizar(`${c.numero} ${c.referencia} ${nomeFornecedor(db, c.fornecedorId)}`);
          if (!alvo.includes(t)) return false;
        }
        return true;
      })
      .sort((a, b) => b.data.localeCompare(a.data) || b.numero.localeCompare(a.numero));
  }, [db, busca, fornecedor, estado, de, ate]);

  const pag = usePaginacao(filtradas, 10);
  const detalhe = detalheId ? db.compras.find((c) => c.id === detalheId) : undefined;
  const total = filtradas.reduce((s, c) => s + c.total, 0);
  const temFiltros = !!(busca || fornecedor || estado || de || ate);

  const confirmarRececao = async () => {
    if (!aReceber) return;
    const r = await receberCompra(aReceber.id);
    if (r.ok) toast.sucesso(`Compra ${aReceber.numero} recebida. O stock foi atualizado.`);
    else toast.erro(r.erro);
  };

  return (
    <>
      <CabecalhoPagina
        titulo="Compras"
        descricao="Registe compras a fornecedores. Ao receber a mercadoria, o stock é atualizado automaticamente."
        acoes={
          <Botao onClick={() => setEdicao("nova")}>
            <Plus className="h-4 w-4" /> Nova compra
          </Botao>
        }
      />

      <Cartao>
        <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <CampoPesquisa
            valor={busca}
            aoMudar={(v) => {
              setBusca(v);
              pag.setPagina(1);
            }}
            placeholder="Número, referência ou fornecedor…"
            rotulo="Pesquisar compras"
            className="lg:col-span-2"
          />
          <Seleccao value={fornecedor} onChange={(e) => { setFornecedor(e.target.value); pag.setPagina(1); }} aria-label="Filtrar por fornecedor">
            <option value="">Todos os fornecedores</option>
            {db.fornecedores.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nome}
              </option>
            ))}
          </Seleccao>
          <Seleccao value={estado} onChange={(e) => { setEstado(e.target.value); pag.setPagina(1); }} aria-label="Filtrar por estado">
            <option value="">Todos os estados</option>
            <option value="rascunho">Rascunho</option>
            <option value="pendente">Pendente</option>
            <option value="recebida">Recebida</option>
          </Seleccao>
          <div className="flex items-center gap-2">
            <Entrada type="date" value={de} onChange={(e) => { setDe(e.target.value); pag.setPagina(1); }} aria-label="Data inicial" />
            <span className="text-slate-400">–</span>
            <Entrada type="date" value={ate} onChange={(e) => { setAte(e.target.value); pag.setPagina(1); }} aria-label="Data final" />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2 text-sm text-slate-600">
          <span>
            {filtradas.length} compra(s) · total {kz(total)}
          </span>
          {temFiltros && (
            <Botao
              tamanho="sm"
              variante="fantasma"
              onClick={() => {
                setBusca("");
                setFornecedor("");
                setEstado("");
                setDe("");
                setAte("");
              }}
            >
              Limpar filtros
            </Botao>
          )}
        </div>

        {filtradas.length === 0 ? (
          <EstadoVazio
            icone={<ShoppingBag className="h-6 w-6" />}
            titulo={temFiltros ? "Nenhuma compra com estes filtros" : "Ainda não há compras registadas"}
            descricao={temFiltros ? "Ajuste ou limpe os filtros." : "Registe a primeira compra para dar entrada de mercadoria no stock."}
            acao={
              <Botao onClick={() => setEdicao("nova")}>
                <Plus className="h-4 w-4" /> Nova compra
              </Botao>
            }
          />
        ) : (
          <>
            <Tabela>
              <TCabecalho>
                <tr>
                  <TH>Compra</TH>
                  <TH>Data</TH>
                  <TH>Fornecedor</TH>
                  <TH>Referência</TH>
                  <TH>Estado</TH>
                  <TH direita>Total</TH>
                  <TH direita>Ações</TH>
                </tr>
              </TCabecalho>
              <TCorpo>
                {pag.visiveis.map((c) => (
                  <TR key={c.id} aoClicar={() => setDetalheId(c.id)}>
                    <TD className="whitespace-nowrap font-medium">{c.numero}</TD>
                    <TD>{dataCurta(c.data)}</TD>
                    <TD>{nomeFornecedor(db, c.fornecedorId)}</TD>
                    <TD>{c.referencia || "—"}</TD>
                    <TD>
                      <Distintivo tom={TOM_ESTADO[c.estado]}>{NOMES_ESTADO[c.estado]}</Distintivo>
                    </TD>
                    <TD direita>{kz(c.total)}</TD>
                    <TD direita>
                      <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                        <Botao tamanho="sm" variante="secundario" onClick={() => setDetalheId(c.id)} aria-label={`Consultar compra ${c.numero}`}>
                          <Eye className="h-4 w-4" /> Ver
                        </Botao>
                        {!c.stockAtualizado && (
                          <Botao tamanho="sm" variante="secundario" onClick={() => setEdicao(c)} aria-label={`Editar compra ${c.numero}`}>
                            <Pencil className="h-4 w-4" /> Editar
                          </Botao>
                        )}
                        {c.estado === "pendente" && !c.stockAtualizado && (
                          <Botao tamanho="sm" onClick={() => setAReceber(c)} aria-label={`Marcar compra ${c.numero} como recebida`}>
                            <PackageCheck className="h-4 w-4" /> Receber
                          </Botao>
                        )}
                      </div>
                    </TD>
                  </TR>
                ))}
              </TCorpo>
            </Tabela>
            <Paginacao {...pag} setPagina={pag.setPagina} />
          </>
        )}
      </Cartao>

      {edicao && <ModalCompra compra={edicao === "nova" ? null : edicao} aoFechar={() => setEdicao(null)} />}
      {detalhe && (
        <ModalDetalhe
          db={db}
          compra={detalhe}
          aoFechar={() => setDetalheId(null)}
          aoEditar={() => {
            setDetalheId(null);
            setEdicao(detalhe);
          }}
          aoReceber={() => {
            setDetalheId(null);
            setAReceber(detalhe);
          }}
        />
      )}
      <ConfirmarAcao
        aberto={!!aReceber}
        aoFechar={() => setAReceber(null)}
        aoConfirmar={confirmarRececao}
        titulo="Marcar compra como recebida?"
        mensagem={`Ao confirmar, as quantidades da compra ${aReceber?.numero ?? ""} entram no stock e o custo dos produtos é atualizado. Esta ação só pode ser feita uma vez: o stock nunca é atualizado duas vezes pela mesma compra.`}
        textoConfirmar="Confirmar receção"
        perigo={false}
      />
    </>
  );
}

function ModalCompra({ compra, aoFechar }: { compra: Compra | null; aoFechar: () => void }) {
  const { db, guardarCompra } = useStore();
  const toast = useToast();
  const [fornecedorId, setFornecedorId] = useState(compra?.fornecedorId ?? "");
  const [referencia, setReferencia] = useState(compra?.referencia ?? "");
  const [data, setData] = useState(compra?.data ?? hojeChave());
  const [estado, setEstado] = useState<EstadoCompra>(compra?.estado ?? "pendente");
  const [taxaId, setTaxaId] = useState(compra?.taxaId ?? db.taxas[0]?.id ?? "");
  const [desconto, setDesconto] = useState(compra && compra.desconto ? String(compra.desconto) : "");
  const [linhas, setLinhas] = useState<LinhaForm[]>(
    compra ? compra.linhas.map((l) => ({ produtoId: l.produtoId, qtd: String(l.qtd), custo: String(l.custo) })) : [],
  );
  const [pesquisa, setPesquisa] = useState("");
  const [erros, setErros] = useState<{ fornecedor?: string; data?: string; linhas?: string; desconto?: string }>({});
  const [confirmar, setConfirmar] = useState(false);

  const sugestoes = useMemo(() => {
    const t = normalizar(pesquisa.trim());
    if (!t) return [];
    return db.produtos
      .filter((p) => p.ativo && (normalizar(p.nome).includes(t) || p.codigo.toLowerCase().includes(t) || p.barras.includes(t)))
      .slice(0, 6);
  }, [db.produtos, pesquisa]);

  const linhasNum = linhas.map((l) => ({ produtoId: l.produtoId, qtd: numeroOuZero(l.qtd), custo: numeroOuZero(l.custo) }));
  const descNum = numeroOuZero(desconto);
  const tot = totaisCompra(linhasNum, descNum, taxaId, db.taxas);
  const taxa = db.taxas.find((t) => t.id === taxaId);

  const adicionar = (produtoId: string) => {
    const p = db.produtos.find((x) => x.id === produtoId);
    if (!p) return;
    setLinhas((ls) => {
      const i = ls.findIndex((l) => l.produtoId === produtoId);
      if (i >= 0) return ls.map((l, k) => (k === i ? { ...l, qtd: String(numeroOuZero(l.qtd) + 1) } : l));
      return [...ls, { produtoId, qtd: "1", custo: String(p.custo) }];
    });
    setPesquisa("");
    setErros((e) => ({ ...e, linhas: undefined }));
  };

  const mudarLinha = (i: number, k: "qtd" | "custo", v: string) => setLinhas((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: v } : l)));

  const validar = (): boolean => {
    const e: typeof erros = {};
    if (!fornecedorId) e.fornecedor = "Selecione o fornecedor.";
    if (!data) e.data = "Indique a data da compra.";
    if (linhas.length === 0) e.linhas = "Adicione pelo menos um produto.";
    else if (linhasNum.some((l) => !(l.qtd > 0))) e.linhas = "Todas as quantidades têm de ser superiores a zero.";
    else if (linhas.some((l) => !Number.isFinite(lerNumero(l.custo)) || lerNumero(l.custo) < 0)) e.linhas = "Verifique os preços de custo.";
    if (desconto.trim() && (!Number.isFinite(lerNumero(desconto)) || descNum < 0)) e.desconto = "Desconto inválido.";
    else if (descNum > tot.subtotal) e.desconto = "O desconto não pode ser superior ao subtotal.";
    setErros(e);
    return Object.keys(e).length === 0;
  };

  const gravar = async () => {
    const r = await guardarCompra({
      id: compra?.id,
      fornecedorId,
      referencia: referencia.trim(),
      data,
      linhas: linhasNum,
      desconto: descNum,
      taxaId,
      estado,
    });
    if (!r.ok) {
      toast.erro(r.erro);
      return;
    }
    toast.sucesso(estado === "recebida" ? "Compra guardada e recebida. O stock foi atualizado." : "Compra guardada com sucesso.");
    aoFechar();
  };

  const submeter = (ev: FormEvent) => {
    ev.preventDefault();
    if (!validar()) return;
    if (estado === "recebida") setConfirmar(true);
    else gravar();
  };

  return (
    <>
      <Modal
        aberto
        aoFechar={aoFechar}
        titulo={compra ? `Editar compra ${compra.numero}` : "Nova compra"}
        descricao="Os campos com * são obrigatórios."
        largura="xl"
        rodape={
          <>
            <Botao variante="secundario" onClick={aoFechar}>
              Cancelar
            </Botao>
            <Botao type="submit" form="form-compra">
              Guardar compra
            </Botao>
          </>
        }
      >
        <form id="form-compra" onSubmit={submeter} noValidate className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Campo rotulo="Fornecedor" obrigatorio erro={erros.fornecedor} className="lg:col-span-2">
              {(p) => (
                <Seleccao {...p} value={fornecedorId} onChange={(e) => { setFornecedorId(e.target.value); setErros((x) => ({ ...x, fornecedor: undefined })); }}>
                  <option value="">Selecione o fornecedor…</option>
                  {db.fornecedores.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.nome}
                    </option>
                  ))}
                </Seleccao>
              )}
            </Campo>
            <Campo rotulo="Referência do documento do fornecedor">
              {(p) => <Entrada {...p} value={referencia} onChange={(e) => setReferencia(e.target.value)} placeholder="Ex.: FT 1234" />}
            </Campo>
            <Campo rotulo="Data da compra" obrigatorio erro={erros.data}>
              {(p) => <Entrada {...p} type="date" value={data} onChange={(e) => { setData(e.target.value); setErros((x) => ({ ...x, data: undefined })); }} />}
            </Campo>
            <Campo rotulo="Estado" className="lg:col-span-2">
              {(p) => (
                <Seleccao {...p} value={estado} onChange={(e) => setEstado(e.target.value as EstadoCompra)}>
                  <option value="rascunho">Rascunho (não é definitiva)</option>
                  <option value="pendente">Pendente (encomendada, a aguardar mercadoria)</option>
                  <option value="recebida">Recebida (entra no stock ao guardar)</option>
                </Seleccao>
              )}
            </Campo>
            <Campo rotulo="Imposto aplicável" className="lg:col-span-2" ajuda="As taxas são definidas nas configurações, conforme a legislação aplicável.">
              {(p) => (
                <Seleccao {...p} value={taxaId} onChange={(e) => setTaxaId(e.target.value)}>
                  {db.taxas.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nome} ({t.percentagem}%)
                    </option>
                  ))}
                </Seleccao>
              )}
            </Campo>
          </div>

          {estado === "recebida" && (
            <Aviso tom="amarelo" titulo="Atenção">
              Ao guardar com o estado «Recebida», as quantidades entram imediatamente no stock (uma única vez) e a compra deixa de poder ser editada.
            </Aviso>
          )}

          <div>
            <h3 className="mb-2 text-sm font-semibold text-slate-900">Produtos da compra</h3>
            <div className="relative mb-3 max-w-md">
              <CampoPesquisa valor={pesquisa} aoMudar={setPesquisa} placeholder="Pesquisar produto por nome, código ou código de barras…" rotulo="Adicionar produto" />
              {sugestoes.length > 0 && (
                <ul className="absolute left-0 right-0 top-11 z-10 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-pop">
                  {sugestoes.map((p) => (
                    <li key={p.id}>
                      <button type="button" onClick={() => adicionar(p.id)} className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left hover:bg-slate-50">
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-slate-900">{p.nome}</span>
                          <span className="block text-xs text-slate-500">
                            {p.codigo} · stock {p.stock}
                          </span>
                        </span>
                        <span className="shrink-0 text-xs text-slate-600">Custo {kz(p.custo)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {pesquisa.trim().length > 0 && sugestoes.length === 0 && <p className="mt-1 text-xs text-slate-500">Nenhum produto ativo encontrado.</p>}
            </div>
            {erros.linhas && <p className="mb-2 text-sm text-red-600">{erros.linhas}</p>}

            {linhas.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">Pesquise e selecione produtos para os adicionar à compra.</p>
            ) : (
              <div className="rounded-lg border border-slate-200">
                <Tabela>
                  <TCabecalho>
                    <tr>
                      <TH>Produto</TH>
                      <TH className="w-28" direita>Quantidade</TH>
                      <TH className="w-40" direita>Custo unitário (Kz)</TH>
                      <TH direita>Subtotal</TH>
                      <TH className="w-12"><span className="sr-only">Remover</span></TH>
                    </tr>
                  </TCabecalho>
                  <TCorpo>
                    {linhas.map((l, i) => (
                      <TR key={l.produtoId}>
                        <TD className="font-medium">{nomeProduto(db, l.produtoId)}</TD>
                        <TD>
                          <Entrada inputMode="decimal" value={l.qtd} onChange={(e) => mudarLinha(i, "qtd", e.target.value)} aria-label={`Quantidade de ${nomeProduto(db, l.produtoId)}`} className="text-right" />
                        </TD>
                        <TD>
                          <Entrada inputMode="decimal" value={l.custo} onChange={(e) => mudarLinha(i, "custo", e.target.value)} aria-label={`Custo unitário de ${nomeProduto(db, l.produtoId)}`} className="text-right" />
                        </TD>
                        <TD direita>{kz(linhasNum[i].qtd * linhasNum[i].custo)}</TD>
                        <TD>
                          <Botao tamanho="sm" variante="fantasma" onClick={() => setLinhas((ls) => ls.filter((_, j) => j !== i))} aria-label={`Remover ${nomeProduto(db, l.produtoId)}`}>
                            <Trash2 className="h-4 w-4 text-red-600" />
                          </Botao>
                        </TD>
                      </TR>
                    ))}
                  </TCorpo>
                </Tabela>
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Desconto (Kz)" erro={erros.desconto} ajuda="Desconto total concedido pelo fornecedor, antes do imposto.">
              {(p) => <Entrada {...p} inputMode="decimal" value={desconto} onChange={(e) => { setDesconto(e.target.value); setErros((x) => ({ ...x, desconto: undefined })); }} placeholder="0" />}
            </Campo>
            <TotaisCompra subtotal={tot.subtotal} desconto={tot.desconto} imposto={tot.imposto} total={tot.total} taxaNome={taxa ? `${taxa.nome} (${taxa.percentagem}%)` : ""} />
          </div>
        </form>
      </Modal>
      <ConfirmarAcao
        aberto={confirmar}
        aoFechar={() => setConfirmar(false)}
        aoConfirmar={gravar}
        titulo="Guardar e receber a compra?"
        mensagem="O stock dos produtos será atualizado agora, uma única vez, e a compra deixará de poder ser editada."
        textoConfirmar="Guardar e receber"
        perigo={false}
      />
    </>
  );
}

function TotaisCompra({ subtotal, desconto, imposto, total, taxaNome }: { subtotal: number; desconto: number; imposto: number; total: number; taxaNome: string }) {
  return (
    <dl className="space-y-1.5 rounded-lg bg-slate-50 p-4 text-sm">
      <Linha rotulo="Subtotal" valor={kz(subtotal)} />
      <Linha rotulo="Desconto" valor={`- ${kz(desconto)}`} />
      <Linha rotulo={`Imposto${taxaNome ? ` · ${taxaNome}` : ""}`} valor={kz(imposto)} />
      <div className="border-t border-slate-200 pt-2">
        <Linha rotulo="Total da compra" valor={kz(total)} forte />
      </div>
    </dl>
  );
}

function Linha({ rotulo, valor, forte }: { rotulo: string; valor: string; forte?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 ${forte ? "text-base font-bold text-slate-900" : "text-slate-600"}`}>
      <dt>{rotulo}</dt>
      <dd className="tabular-nums">{valor}</dd>
    </div>
  );
}

function ModalDetalhe({ db, compra, aoFechar, aoEditar, aoReceber }: { db: BaseDados; compra: Compra; aoFechar: () => void; aoEditar: () => void; aoReceber: () => void }) {
  const { guardarCompra } = useStore();
  const toast = useToast();
  const tot = totaisCompra(compra.linhas, compra.desconto, compra.taxaId, db.taxas);
  const taxa = db.taxas.find((t) => t.id === compra.taxaId);

  const passarPendente = async () => {
    const r = await guardarCompra({
      id: compra.id,
      fornecedorId: compra.fornecedorId,
      referencia: compra.referencia,
      data: compra.data,
      linhas: compra.linhas,
      desconto: compra.desconto,
      taxaId: compra.taxaId,
      estado: "pendente",
    });
    if (r.ok) {
      toast.sucesso("Compra passada a pendente.");
      aoFechar();
    } else toast.erro(r.erro);
  };

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={`Compra ${compra.numero}`}
      descricao={`${nomeFornecedor(db, compra.fornecedorId)} · ${dataCurta(compra.data)}`}
      largura="lg"
      rodape={
        <>
          <Botao variante="secundario" onClick={aoFechar}>
            Fechar
          </Botao>
          {compra.estado === "rascunho" && (
            <Botao variante="secundario" onClick={passarPendente}>
              Passar a pendente
            </Botao>
          )}
          {!compra.stockAtualizado && (
            <Botao variante="secundario" onClick={aoEditar}>
              <Pencil className="h-4 w-4" /> Editar
            </Botao>
          )}
          {compra.estado === "pendente" && !compra.stockAtualizado && (
            <Botao onClick={aoReceber}>
              <PackageCheck className="h-4 w-4" /> Marcar como recebida
            </Botao>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Distintivo tom={TOM_ESTADO[compra.estado]}>{NOMES_ESTADO[compra.estado]}</Distintivo>
          <span className="text-slate-600">Referência do fornecedor: {compra.referencia || "não indicada"}</span>
        </div>
        {compra.stockAtualizado ? (
          <Aviso tom="verde">Compra recebida: o stock já foi atualizado e esta compra está em modo só de leitura.</Aviso>
        ) : compra.estado === "rascunho" ? (
          <Aviso tom="cinza">Rascunho: ainda não é uma compra definitiva e não afeta o stock.</Aviso>
        ) : (
          <Aviso tom="amarelo">Pendente: o stock só será atualizado quando marcar a compra como recebida.</Aviso>
        )}
        <div className="rounded-lg border border-slate-200">
          <Tabela>
            <TCabecalho>
              <tr>
                <TH>Produto</TH>
                <TH direita>Quantidade</TH>
                <TH direita>Custo unitário</TH>
                <TH direita>Subtotal</TH>
              </tr>
            </TCabecalho>
            <TCorpo>
              {compra.linhas.map((l) => (
                <TR key={l.produtoId}>
                  <TD>{nomeProduto(db, l.produtoId)}</TD>
                  <TD direita>{l.qtd}</TD>
                  <TD direita>{kz(l.custo)}</TD>
                  <TD direita>{kz(l.qtd * l.custo)}</TD>
                </TR>
              ))}
            </TCorpo>
          </Tabela>
        </div>
        <div className="ml-auto max-w-xs">
          <TotaisCompra subtotal={tot.subtotal} desconto={tot.desconto} imposto={tot.imposto} total={tot.total} taxaNome={taxa ? `${taxa.nome} (${taxa.percentagem}%)` : ""} />
        </div>
      </div>
    </Modal>
  );
}
