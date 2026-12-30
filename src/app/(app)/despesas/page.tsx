"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Eye, Pencil, Plus, Receipt } from "lucide-react";
import { useStore } from "@/store/StoreProvider";
import {
  Aviso,
  Botao,
  CabecalhoPagina,
  Campo,
  CampoPesquisa,
  Cartao,
  Distintivo,
  Entrada,
  EstadoVazio,
  AreaTexto,
  Indicador,
  Interruptor,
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
import { lerNumero } from "@/lib/csv";
import { CATEGORIAS_DESPESA } from "@/lib/constants";
import { METODOS_PAGAMENTO } from "@/lib/constants";
import { saldoGaveta, sessaoAberta } from "@/lib/selectors";
import type { Despesa, MetodoPagamento } from "@/lib/types";

export default function PaginaDespesas() {
  const { db, pode } = useStore();
  const inicial = useParametroUrl("q");
  const [busca, setBusca] = useState(inicial);
  const [categoria, setCategoria] = useState("");
  const [metodo, setMetodo] = useState("");
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const [edicao, setEdicao] = useState<Despesa | "nova" | null>(null);
  const [detalheId, setDetalheId] = useState<string | null>(null);
  const podeRegistar = pode("despesas.registar");

  const filtradas = useMemo(() => {
    const t = normalizar(busca.trim());
    return db.despesas
      .filter((d) => {
        if (categoria && d.categoria !== categoria) return false;
        if (metodo && d.metodo !== metodo) return false;
        if (de && d.data < de) return false;
        if (ate && d.data > ate) return false;
        if (t && !normalizar(`${d.descricao} ${d.categoria} ${d.obs}`).includes(t)) return false;
        return true;
      })
      .sort((a, b) => b.data.localeCompare(a.data));
  }, [db.despesas, busca, categoria, metodo, de, ate]);

  const pag = usePaginacao(filtradas, 10);
  const detalhe = detalheId ? db.despesas.find((d) => d.id === detalheId) : undefined;
  const total = filtradas.reduce((s, d) => s + d.valor, 0);
  const daCaixa = filtradas.filter((d) => d.pagaPelaCaixa).reduce((s, d) => s + d.valor, 0);
  const porCategoria = useMemo(() => {
    const m = new Map<string, number>();
    for (const d of filtradas) m.set(d.categoria, (m.get(d.categoria) ?? 0) + d.valor);
    return Array.from(m.entries()).sort((a, b) => b[1] - a[1]);
  }, [filtradas]);
  const temFiltros = !!(busca || categoria || metodo || de || ate);

  return (
    <>
      <CabecalhoPagina
        titulo="Despesas"
        descricao="Registe as despesas do mini-mercado. As pagas em dinheiro da caixa ficam registadas como saída no módulo de caixa."
        acoes={
          <Botao onClick={() => setEdicao("nova")} disabled={!podeRegistar}>
            <Plus className="h-4 w-4" /> Nova despesa
          </Botao>
        }
      />
      {!podeRegistar && (
        <div className="mb-4">
          <Aviso tom="amarelo">O seu perfil não tem permissão para registar ou editar despesas. Pode apenas consultá-las.</Aviso>
        </div>
      )}

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Indicador rotulo="Total das despesas" valor={kz(total)} detalhe={`${filtradas.length} despesa(s) no filtro`} icone={<Receipt className="h-5 w-5" />} tom="vermelho" />
        <Indicador rotulo="Pagas com dinheiro da caixa" valor={kz(daCaixa)} detalhe="Saídas registadas na caixa" icone={<Receipt className="h-5 w-5" />} tom="amarelo" />
        <Indicador rotulo="Maior categoria" valor={porCategoria[0]?.[0] ?? "—"} detalhe={porCategoria[0] ? kz(porCategoria[0][1]) : "Sem despesas"} icone={<Receipt className="h-5 w-5" />} tom="azul" />
      </div>

      <Cartao>
        <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <CampoPesquisa
            valor={busca}
            aoMudar={(v) => {
              setBusca(v);
              pag.setPagina(1);
            }}
            placeholder="Pesquisar descrição ou observações…"
            rotulo="Pesquisar despesas"
            className="lg:col-span-2"
          />
          <Seleccao value={categoria} onChange={(e) => { setCategoria(e.target.value); pag.setPagina(1); }} aria-label="Filtrar por categoria">
            <option value="">Todas as categorias</option>
            {CATEGORIAS_DESPESA.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Seleccao>
          <Seleccao value={metodo} onChange={(e) => { setMetodo(e.target.value); pag.setPagina(1); }} aria-label="Filtrar por método de pagamento">
            <option value="">Todos os métodos</option>
            {METODOS_PAGAMENTO.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </Seleccao>
          <div className="flex items-center gap-2">
            <Entrada type="date" value={de} onChange={(e) => { setDe(e.target.value); pag.setPagina(1); }} aria-label="Data inicial" />
            <span className="text-slate-400">–</span>
            <Entrada type="date" value={ate} onChange={(e) => { setAte(e.target.value); pag.setPagina(1); }} aria-label="Data final" />
          </div>
        </div>
        {temFiltros && (
          <div className="flex justify-end border-b border-slate-100 px-4 py-2">
            <Botao
              tamanho="sm"
              variante="fantasma"
              onClick={() => {
                setBusca("");
                setCategoria("");
                setMetodo("");
                setDe("");
                setAte("");
              }}
            >
              Limpar filtros
            </Botao>
          </div>
        )}

        {filtradas.length === 0 ? (
          <EstadoVazio
            icone={<Receipt className="h-6 w-6" />}
            titulo={temFiltros ? "Nenhuma despesa com estes filtros" : "Ainda não há despesas registadas"}
            descricao={temFiltros ? "Ajuste ou limpe os filtros." : "Registe a primeira despesa (renda, energia, transporte, salários…)."}
            acao={
              podeRegistar ? (
                <Botao onClick={() => setEdicao("nova")}>
                  <Plus className="h-4 w-4" /> Nova despesa
                </Botao>
              ) : undefined
            }
          />
        ) : (
          <>
            <Tabela>
              <TCabecalho>
                <tr>
                  <TH>Data</TH>
                  <TH>Descrição</TH>
                  <TH>Categoria</TH>
                  <TH>Método</TH>
                  <TH direita>Valor</TH>
                  <TH direita>Ações</TH>
                </tr>
              </TCabecalho>
              <TCorpo>
                {pag.visiveis.map((d) => (
                  <TR key={d.id} aoClicar={() => setDetalheId(d.id)}>
                    <TD className="whitespace-nowrap">{dataCurta(d.data)}</TD>
                    <TD className="font-medium">
                      {d.descricao}
                      {d.pagaPelaCaixa && (
                        <Distintivo tom="amarelo" className="ml-2">
                          Da caixa
                        </Distintivo>
                      )}
                    </TD>
                    <TD>{d.categoria}</TD>
                    <TD>{d.metodo}</TD>
                    <TD direita>{kz(d.valor)}</TD>
                    <TD direita>
                      <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                        <Botao tamanho="sm" variante="secundario" onClick={() => setDetalheId(d.id)} aria-label={`Consultar ${d.descricao}`}>
                          <Eye className="h-4 w-4" /> Ver
                        </Botao>
                        {podeRegistar && (
                          <Botao tamanho="sm" variante="secundario" onClick={() => setEdicao(d)} aria-label={`Editar ${d.descricao}`}>
                            <Pencil className="h-4 w-4" /> Editar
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

      {porCategoria.length > 0 && (
        <Cartao className="mt-4">
          <div className="border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Despesas por categoria (no filtro atual)</h2>
          </div>
          <ul className="divide-y divide-slate-100">
            {porCategoria.map(([nome, valor]) => (
              <li key={nome} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                <span className="text-slate-700">{nome}</span>
                <span className="tabular-nums font-medium text-slate-900">{kz(valor)}</span>
              </li>
            ))}
          </ul>
        </Cartao>
      )}

      {edicao && <ModalDespesa despesa={edicao === "nova" ? null : edicao} aoFechar={() => setEdicao(null)} />}
      {detalhe && (
        <Modal
          aberto
          aoFechar={() => setDetalheId(null)}
          titulo={detalhe.descricao}
          descricao={dataCurta(detalhe.data)}
          rodape={
            <>
              <Botao variante="secundario" onClick={() => setDetalheId(null)}>
                Fechar
              </Botao>
              {podeRegistar && (
                <Botao
                  onClick={() => {
                    setDetalheId(null);
                    setEdicao(detalhe);
                  }}
                >
                  <Pencil className="h-4 w-4" /> Editar
                </Botao>
              )}
            </>
          }
        >
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <Info rotulo="Categoria" valor={detalhe.categoria} />
            <Info rotulo="Valor" valor={kz(detalhe.valor)} />
            <Info rotulo="Método de pagamento" valor={detalhe.metodo} />
            <Info rotulo="Registo na caixa" valor={detalhe.pagaPelaCaixa ? "Paga com dinheiro da caixa (saída registada)" : "Não afeta a gaveta da caixa"} />
            <div className="sm:col-span-2">
              <Info rotulo="Observações" valor={detalhe.obs} />
            </div>
          </dl>
        </Modal>
      )}
    </>
  );
}

function ModalDespesa({ despesa, aoFechar }: { despesa: Despesa | null; aoFechar: () => void }) {
  const { db, guardarDespesa } = useStore();
  const toast = useToast();
  const [descricao, setDescricao] = useState(despesa?.descricao ?? "");
  const [cat, setCat] = useState(despesa?.categoria ?? CATEGORIAS_DESPESA[0]);
  const [valor, setValor] = useState(despesa ? String(despesa.valor) : "");
  const [data, setData] = useState(despesa?.data ?? hojeChave());
  const [met, setMet] = useState<MetodoPagamento>(despesa?.metodo ?? "Dinheiro");
  const [obs, setObs] = useState(despesa?.obs ?? "");
  const [daCaixa, setDaCaixa] = useState(despesa?.pagaPelaCaixa ?? false);
  const [erros, setErros] = useState<{ descricao?: string; valor?: string; data?: string }>({});

  const sessao = sessaoAberta(db);
  const gaveta = sessao ? saldoGaveta(db, sessao.id) : 0;
  const ligada = daCaixa && met === "Dinheiro";
  const valorNum = lerNumero(valor);
  // Ao editar, o movimento anterior é devolvido à gaveta antes de aplicar o novo.
  const anterior = despesa?.pagaPelaCaixa ? despesa.valor : 0;
  const semDinheiro = ligada && !!sessao && Number.isFinite(valorNum) && valorNum > gaveta + anterior;

  const submeter = async (ev: FormEvent) => {
    ev.preventDefault();
    const e: typeof erros = {};
    if (!descricao.trim()) e.descricao = "Indique a descrição da despesa.";
    if (!Number.isFinite(valorNum) || valorNum <= 0) e.valor = "Indique um valor superior a zero.";
    if (!data) e.data = "Indique a data da despesa.";
    setErros(e);
    if (Object.keys(e).length > 0) return;
    const r = await guardarDespesa({
      id: despesa?.id,
      descricao: descricao.trim(),
      categoria: cat,
      valor: valorNum,
      data,
      metodo: met,
      obs: obs.trim(),
      pagaPelaCaixa: ligada,
    });
    if (!r.ok) {
      toast.erro(r.erro);
      return;
    }
    toast.sucesso(despesa ? "Despesa atualizada com sucesso." : ligada ? "Despesa registada e saída lançada na caixa." : "Despesa registada com sucesso.");
    aoFechar();
  };

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={despesa ? "Editar despesa" : "Nova despesa"}
      descricao="Os campos com * são obrigatórios."
      largura="lg"
      rodape={
        <>
          <Botao variante="secundario" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao type="submit" form="form-despesa">
            Guardar despesa
          </Botao>
        </>
      }
    >
      <form id="form-despesa" onSubmit={submeter} noValidate className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Descrição" obrigatorio erro={erros.descricao} className="sm:col-span-2">
          {(p) => <Entrada {...p} value={descricao} onChange={(e) => { setDescricao(e.target.value); setErros((x) => ({ ...x, descricao: undefined })); }} data-autofocus />}
        </Campo>
        <Campo rotulo="Categoria" obrigatorio>
          {(p) => (
            <Seleccao {...p} value={cat} onChange={(e) => setCat(e.target.value)}>
              {CATEGORIAS_DESPESA.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Seleccao>
          )}
        </Campo>
        <Campo rotulo="Valor (Kz)" obrigatorio erro={erros.valor}>
          {(p) => <Entrada {...p} inputMode="decimal" value={valor} onChange={(e) => { setValor(e.target.value); setErros((x) => ({ ...x, valor: undefined })); }} placeholder="0,00" />}
        </Campo>
        <Campo rotulo="Data" obrigatorio erro={erros.data}>
          {(p) => <Entrada {...p} type="date" value={data} onChange={(e) => { setData(e.target.value); setErros((x) => ({ ...x, data: undefined })); }} />}
        </Campo>
        <Campo rotulo="Método de pagamento" obrigatorio>
          {(p) => (
            <Seleccao {...p} value={met} onChange={(e) => setMet(e.target.value as MetodoPagamento)}>
              {METODOS_PAGAMENTO.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Seleccao>
          )}
        </Campo>
        {met === "Dinheiro" && (
          <div className="rounded-lg border border-slate-200 p-3 sm:col-span-2">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-900">Paga com dinheiro da caixa</p>
                <p className="text-xs text-slate-500">Regista automaticamente a saída no módulo Caixa e Movimentos.</p>
              </div>
              <Interruptor ligado={daCaixa} aoMudar={setDaCaixa} rotulo="Paga com dinheiro da caixa" />
            </div>
            {ligada && !sessao && (
              <div className="mt-3">
                <Aviso tom="vermelho">A caixa está fechada. Abra a caixa para registar uma despesa paga em dinheiro da caixa.</Aviso>
              </div>
            )}
            {ligada && sessao && (
              <p className={`mt-2 text-xs ${semDinheiro ? "font-medium text-red-600" : "text-slate-600"}`}>
                Dinheiro disponível na gaveta: {kz(gaveta + anterior)}
                {semDinheiro ? ": insuficiente para esta despesa." : ""}
              </p>
            )}
          </div>
        )}
        <Campo rotulo="Observações" className="sm:col-span-2">
          {(p) => <AreaTexto {...p} value={obs} onChange={(e) => setObs(e.target.value)} />}
        </Campo>
      </form>
    </Modal>
  );
}

function Info({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div>
      <dt className="text-xs font-medium text-slate-500">{rotulo}</dt>
      <dd className="mt-0.5 text-slate-900">{valor || <span className="text-slate-400">Não indicado</span>}</dd>
    </div>
  );
}
