"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { Eye, Pencil, Phone, Plus, Users } from "lucide-react";
import { useStore } from "@/store/StoreProvider";
import {
  AreaTexto,
  Botao,
  CabecalhoPagina,
  Campo,
  CampoPesquisa,
  Cartao,
  Distintivo,
  Entrada,
  EstadoVazio,
  Indicador,
  Modal,
  Paginacao,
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
import { dataCurta, dataHora, kz, normalizar } from "@/lib/format";
import { documentosDoCliente, rankingProdutos, totalCompradoCliente } from "@/lib/selectors";
import { contaComoVenda, NOMES_TIPO_DOCUMENTO } from "@/lib/calc";
import type { BaseDados, Cliente } from "@/lib/types";

interface FormCliente {
  nome: string;
  nif: string;
  telefone: string;
  email: string;
  endereco: string;
  obs: string;
}

const VAZIO: FormCliente = { nome: "", nif: "", telefone: "", email: "", endereco: "", obs: "" };
const NIF_VALIDO = /^[0-9A-Za-z]{9,14}$/;

export default function PaginaClientes() {
  const { db } = useStore();
  const inicial = useParametroUrl("q");
  const [busca, setBusca] = useState(inicial);
  const [edicao, setEdicao] = useState<Cliente | "novo" | null>(null);
  const [detalheId, setDetalheId] = useState<string | null>(null);

  const filtrados = useMemo(() => {
    const t = normalizar(busca.trim());
    const lista = [...db.clientes].sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
    if (!t) return lista;
    return lista.filter((c) => normalizar(c.nome).includes(t) || c.nif.toLowerCase().includes(t));
  }, [db.clientes, busca]);

  const pag = usePaginacao(filtrados, 10);
  const detalhe = detalheId ? db.clientes.find((c) => c.id === detalheId) : undefined;

  return (
    <>
      <CabecalhoPagina
        titulo="Clientes"
        descricao="Registe clientes para emitir faturas com NIF. Também pode vender a cliente ocasional, sem qualquer registo."
        acoes={
          <Botao onClick={() => setEdicao("novo")}>
            <Plus className="h-4 w-4" /> Novo cliente
          </Botao>
        }
      />

      <Cartao>
        <div className="border-b border-slate-100 p-4">
          <CampoPesquisa
            valor={busca}
            aoMudar={(v) => {
              setBusca(v);
              pag.setPagina(1);
            }}
            placeholder="Pesquisar por nome ou NIF…"
            className="sm:max-w-sm"
            rotulo="Pesquisar clientes"
          />
        </div>
        {filtrados.length === 0 ? (
          <EstadoVazio
            icone={<Users className="h-6 w-6" />}
            titulo={busca ? "Nenhum cliente encontrado" : "Ainda não há clientes registados"}
            descricao={busca ? "Verifique o nome ou o NIF e tente novamente." : "Crie o primeiro cliente para o associar às suas faturas."}
            acao={
              <Botao onClick={() => setEdicao("novo")}>
                <Plus className="h-4 w-4" /> Novo cliente
              </Botao>
            }
          />
        ) : (
          <>
            <Tabela>
              <TCabecalho>
                <tr>
                  <TH>Cliente</TH>
                  <TH>NIF</TH>
                  <TH>Telefone</TH>
                  <TH direita>Total comprado</TH>
                  <TH>Registo</TH>
                  <TH direita>Ações</TH>
                </tr>
              </TCabecalho>
              <TCorpo>
                {pag.visiveis.map((c) => (
                  <TR key={c.id} aoClicar={() => setDetalheId(c.id)}>
                    <TD className="font-medium">{c.nome}</TD>
                    <TD>{c.nif || <span className="text-slate-400">—</span>}</TD>
                    <TD>{c.telefone || <span className="text-slate-400">—</span>}</TD>
                    <TD direita>{kz(totalCompradoCliente(db, c.id))}</TD>
                    <TD>{dataCurta(c.registadoEm)}</TD>
                    <TD direita>
                      <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                        <Botao tamanho="sm" variante="secundario" onClick={() => setDetalheId(c.id)} aria-label={`Consultar ${c.nome}`}>
                          <Eye className="h-4 w-4" /> Ver
                        </Botao>
                        <Botao tamanho="sm" variante="secundario" onClick={() => setEdicao(c)} aria-label={`Editar ${c.nome}`}>
                          <Pencil className="h-4 w-4" /> Editar
                        </Botao>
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

      {edicao && <ModalCliente cliente={edicao === "novo" ? null : edicao} aoFechar={() => setEdicao(null)} />}
      {detalhe && (
        <ModalDetalhe
          db={db}
          cliente={detalhe}
          aoFechar={() => setDetalheId(null)}
          aoEditar={() => {
            setDetalheId(null);
            setEdicao(detalhe);
          }}
        />
      )}
    </>
  );
}

function ModalCliente({ cliente, aoFechar }: { cliente: Cliente | null; aoFechar: () => void }) {
  const { guardarCliente } = useStore();
  const toast = useToast();
  const [f, setF] = useState<FormCliente>(
    cliente
      ? { nome: cliente.nome, nif: cliente.nif, telefone: cliente.telefone, email: cliente.email, endereco: cliente.endereco, obs: cliente.obs }
      : VAZIO,
  );
  const [erros, setErros] = useState<Partial<Record<keyof FormCliente, string>>>({});

  const mudar = (k: keyof FormCliente) => (v: string) => {
    setF((x) => ({ ...x, [k]: v }));
    setErros((e) => ({ ...e, [k]: undefined }));
  };

  const submeter = async (ev: FormEvent) => {
    ev.preventDefault();
    const e: Partial<Record<keyof FormCliente, string>> = {};
    if (!f.nome.trim()) e.nome = "Indique o nome ou a denominação social.";
    if (f.nif.trim() && !NIF_VALIDO.test(f.nif.trim())) e.nif = "NIF inválido (use 9 a 14 letras ou números).";
    if (f.email.trim() && !/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = "E-mail inválido.";
    setErros(e);
    if (Object.keys(e).length > 0) return;
    const r = await guardarCliente({
      id: cliente?.id,
      nome: f.nome.trim(),
      nif: f.nif.trim(),
      telefone: f.telefone.trim(),
      email: f.email.trim(),
      endereco: f.endereco.trim(),
      obs: f.obs.trim(),
    });
    if (!r.ok) {
      toast.erro(r.erro);
      return;
    }
    toast.sucesso(cliente ? "Cliente atualizado com sucesso." : "Cliente criado com sucesso.");
    aoFechar();
  };

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={cliente ? "Editar cliente" : "Novo cliente"}
      descricao={cliente ? `Registado em ${dataCurta(cliente.registadoEm)}` : "Os campos com * são obrigatórios."}
      largura="lg"
      rodape={
        <>
          <Botao variante="secundario" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao type="submit" form="form-cliente">
            Guardar cliente
          </Botao>
        </>
      }
    >
      <form id="form-cliente" onSubmit={submeter} noValidate className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Nome ou denominação social" obrigatorio erro={erros.nome} className="sm:col-span-2">
          {(p) => <Entrada {...p} value={f.nome} onChange={(e) => mudar("nome")(e.target.value)} data-autofocus />}
        </Campo>
        <Campo rotulo="NIF" erro={erros.nif} ajuda="Necessário para faturas com identificação fiscal do cliente.">
          {(p) => <Entrada {...p} value={f.nif} onChange={(e) => mudar("nif")(e.target.value)} />}
        </Campo>
        <Campo rotulo="Telefone">
          {(p) => <Entrada {...p} type="tel" value={f.telefone} onChange={(e) => mudar("telefone")(e.target.value)} placeholder="+244 9XX XXX XXX" />}
        </Campo>
        <Campo rotulo="E-mail" erro={erros.email} className="sm:col-span-2">
          {(p) => <Entrada {...p} type="email" value={f.email} onChange={(e) => mudar("email")(e.target.value)} />}
        </Campo>
        <Campo rotulo="Endereço" className="sm:col-span-2">
          {(p) => <Entrada {...p} value={f.endereco} onChange={(e) => mudar("endereco")(e.target.value)} />}
        </Campo>
        <Campo rotulo="Observações" className="sm:col-span-2">
          {(p) => <AreaTexto {...p} value={f.obs} onChange={(e) => mudar("obs")(e.target.value)} />}
        </Campo>
      </form>
    </Modal>
  );
}

function ModalDetalhe({ db, cliente, aoFechar, aoEditar }: { db: BaseDados; cliente: Cliente; aoFechar: () => void; aoEditar: () => void }) {
  const docs = documentosDoCliente(db, cliente.id);
  const vendas = docs.filter(contaComoVenda);
  const pendentes = docs.filter((d) => d.tipo === "fatura" && d.estado === "Pendente");
  const valorPendente = pendentes.reduce((s, d) => s + d.total, 0);
  const produtos = rankingProdutos(db, vendas).slice(0, 8);

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={cliente.nome}
      descricao={`Cliente registado em ${dataCurta(cliente.registadoEm)}`}
      largura="xl"
      rodape={
        <>
          <Botao variante="secundario" onClick={aoFechar}>
            Fechar
          </Botao>
          <Botao onClick={aoEditar}>
            <Pencil className="h-4 w-4" /> Editar cliente
          </Botao>
        </>
      }
    >
      <div className="space-y-5">
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <Info rotulo="NIF" valor={cliente.nif} />
          <Info rotulo="Telefone" valor={cliente.telefone} icone={<Phone className="h-3.5 w-3.5" />} />
          <Info rotulo="E-mail" valor={cliente.email} />
          <Info rotulo="Endereço" valor={cliente.endereco} />
          <div className="sm:col-span-2">
            <Info rotulo="Observações" valor={cliente.obs} />
          </div>
        </dl>

        <div className="grid gap-3 sm:grid-cols-3">
          <Indicador rotulo="Total comprado" valor={kz(totalCompradoCliente(db, cliente.id))} detalhe={`${vendas.length} compra(s)`} icone={<Users className="h-5 w-5" />} />
          <Indicador rotulo="Faturas pendentes" valor={String(pendentes.length)} detalhe="Por receber" icone={<Users className="h-5 w-5" />} tom={pendentes.length ? "amarelo" : "cinza"} />
          <Indicador rotulo="Valor por receber" valor={kz(valorPendente)} icone={<Users className="h-5 w-5" />} tom={valorPendente > 0 ? "vermelho" : "cinza"} />
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold text-slate-900">Faturas e documentos associados</h3>
          {docs.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">Este cliente ainda não tem documentos emitidos.</p>
          ) : (
            <div className="rounded-lg border border-slate-200">
              <Tabela>
                <TCabecalho>
                  <tr>
                    <TH>Documento</TH>
                    <TH>Data</TH>
                    <TH>Tipo</TH>
                    <TH>Estado</TH>
                    <TH direita>Total</TH>
                  </tr>
                </TCabecalho>
                <TCorpo>
                  {docs.map((d) => (
                    <TR key={d.id}>
                      <TD>
                        <Link href={`/faturacao?q=${encodeURIComponent(d.numero)}`} className="font-medium text-brand-700 underline-offset-2 hover:underline">
                          {d.numero}
                        </Link>
                      </TD>
                      <TD>{dataHora(d.data)}</TD>
                      <TD>{NOMES_TIPO_DOCUMENTO[d.tipo]}</TD>
                      <TD>
                        <Distintivo tom={d.estado === "Paga" ? "verde" : d.estado === "Pendente" ? "amarelo" : "vermelho"}>{d.estado}</Distintivo>
                      </TD>
                      <TD direita>{kz(d.total)}</TD>
                    </TR>
                  ))}
                </TCorpo>
              </Tabela>
            </div>
          )}
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold text-slate-900">Histórico de compras: produtos mais comprados</h3>
          {produtos.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">Sem compras registadas.</p>
          ) : (
            <div className="rounded-lg border border-slate-200">
              <Tabela>
                <TCabecalho>
                  <tr>
                    <TH>Produto</TH>
                    <TH direita>Quantidade</TH>
                    <TH direita>Valor</TH>
                  </tr>
                </TCabecalho>
                <TCorpo>
                  {produtos.map((p) => (
                    <TR key={p.produtoId}>
                      <TD>{p.nome}</TD>
                      <TD direita>{p.qtd}</TD>
                      <TD direita>{kz(p.valor)}</TD>
                    </TR>
                  ))}
                </TCorpo>
              </Tabela>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

function Info({ rotulo, valor, icone }: { rotulo: string; valor: string; icone?: React.ReactNode }) {
  return (
    <div>
      <dt className="flex items-center gap-1 text-xs font-medium text-slate-500">
        {icone}
        {rotulo}
      </dt>
      <dd className="mt-0.5 text-slate-900">{valor || <span className="text-slate-400">Não indicado</span>}</dd>
    </div>
  );
}
