"use client";

import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Building2, Eye, Pencil, Plus } from "lucide-react";
import { useStore } from "@/store/StoreProvider";
import {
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
import { dataCurta, kz, normalizar } from "@/lib/format";
import { estadoStock, nomeCategoria } from "@/lib/selectors";
import type { BaseDados, Fornecedor } from "@/lib/types";

interface FormFornecedor {
  nome: string;
  nif: string;
  telefone: string;
  email: string;
  endereco: string;
  contacto: string;
}

const NIF_VALIDO = /^[0-9A-Za-z]{9,14}$/;
const VAZIO: FormFornecedor = { nome: "", nif: "", telefone: "", email: "", endereco: "", contacto: "" };

const tomEstadoCompra = { rascunho: "cinza", pendente: "amarelo", recebida: "verde" } as const;
const nomeEstadoCompra = { rascunho: "Rascunho", pendente: "Pendente", recebida: "Recebida" } as const;

export default function PaginaFornecedores() {
  const { db } = useStore();
  const inicial = useParametroUrl("q");
  const [busca, setBusca] = useState(inicial);
  const [edicao, setEdicao] = useState<Fornecedor | "novo" | null>(null);
  const [detalheId, setDetalheId] = useState<string | null>(null);

  const filtrados = useMemo(() => {
    const t = normalizar(busca.trim());
    const lista = [...db.fornecedores].sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
    if (!t) return lista;
    return lista.filter((f) => normalizar(f.nome).includes(t) || f.nif.toLowerCase().includes(t) || normalizar(f.contacto).includes(t));
  }, [db.fornecedores, busca]);

  const pag = usePaginacao(filtrados, 10);
  const detalhe = detalheId ? db.fornecedores.find((f) => f.id === detalheId) : undefined;

  return (
    <>
      <CabecalhoPagina
        titulo="Fornecedores"
        descricao="Gestão dos fornecedores, dos produtos que fornecem e das compras realizadas."
        acoes={
          <Botao onClick={() => setEdicao("novo")}>
            <Plus className="h-4 w-4" /> Novo fornecedor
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
            placeholder="Pesquisar por nome, NIF ou pessoa de contacto…"
            className="sm:max-w-sm"
            rotulo="Pesquisar fornecedores"
          />
        </div>
        {filtrados.length === 0 ? (
          <EstadoVazio
            icone={<Building2 className="h-6 w-6" />}
            titulo={busca ? "Nenhum fornecedor encontrado" : "Ainda não há fornecedores"}
            descricao={busca ? "Verifique a pesquisa e tente novamente." : "Registe os seus fornecedores para associar produtos e compras."}
            acao={
              <Botao onClick={() => setEdicao("novo")}>
                <Plus className="h-4 w-4" /> Novo fornecedor
              </Botao>
            }
          />
        ) : (
          <>
            <Tabela>
              <TCabecalho>
                <tr>
                  <TH>Fornecedor</TH>
                  <TH>NIF</TH>
                  <TH>Contacto</TH>
                  <TH>Telefone</TH>
                  <TH direita>Produtos</TH>
                  <TH direita>Compras</TH>
                  <TH direita>Ações</TH>
                </tr>
              </TCabecalho>
              <TCorpo>
                {pag.visiveis.map((f) => (
                  <TR key={f.id} aoClicar={() => setDetalheId(f.id)}>
                    <TD className="font-medium">{f.nome}</TD>
                    <TD>{f.nif || "—"}</TD>
                    <TD>{f.contacto || "—"}</TD>
                    <TD>{f.telefone || "—"}</TD>
                    <TD direita>{db.produtos.filter((p) => p.fornecedorId === f.id).length}</TD>
                    <TD direita>{db.compras.filter((c) => c.fornecedorId === f.id).length}</TD>
                    <TD direita>
                      <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                        <Botao tamanho="sm" variante="secundario" onClick={() => setDetalheId(f.id)} aria-label={`Consultar ${f.nome}`}>
                          <Eye className="h-4 w-4" /> Ver
                        </Botao>
                        <Botao tamanho="sm" variante="secundario" onClick={() => setEdicao(f)} aria-label={`Editar ${f.nome}`}>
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

      {edicao && <ModalFornecedor fornecedor={edicao === "novo" ? null : edicao} aoFechar={() => setEdicao(null)} />}
      {detalhe && (
        <ModalDetalhe
          db={db}
          fornecedor={detalhe}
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

function ModalFornecedor({ fornecedor, aoFechar }: { fornecedor: Fornecedor | null; aoFechar: () => void }) {
  const { guardarFornecedor } = useStore();
  const toast = useToast();
  const [f, setF] = useState<FormFornecedor>(
    fornecedor
      ? { nome: fornecedor.nome, nif: fornecedor.nif, telefone: fornecedor.telefone, email: fornecedor.email, endereco: fornecedor.endereco, contacto: fornecedor.contacto }
      : VAZIO,
  );
  const [erros, setErros] = useState<Partial<Record<keyof FormFornecedor, string>>>({});

  const mudar = (k: keyof FormFornecedor, v: string) => {
    setF((x) => ({ ...x, [k]: v }));
    setErros((e) => ({ ...e, [k]: undefined }));
  };

  const submeter = async (ev: FormEvent) => {
    ev.preventDefault();
    const e: Partial<Record<keyof FormFornecedor, string>> = {};
    if (!f.nome.trim()) e.nome = "Indique o nome ou a denominação social.";
    if (f.nif.trim() && !NIF_VALIDO.test(f.nif.trim())) e.nif = "NIF inválido (use 9 a 14 letras ou números).";
    if (f.email.trim() && !/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = "E-mail inválido.";
    setErros(e);
    if (Object.keys(e).length > 0) return;
    const r = await guardarFornecedor({
      id: fornecedor?.id,
      nome: f.nome.trim(),
      nif: f.nif.trim(),
      telefone: f.telefone.trim(),
      email: f.email.trim(),
      endereco: f.endereco.trim(),
      contacto: f.contacto.trim(),
    });
    if (!r.ok) {
      toast.erro(r.erro);
      return;
    }
    toast.sucesso(fornecedor ? "Fornecedor atualizado com sucesso." : "Fornecedor criado com sucesso.");
    aoFechar();
  };

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={fornecedor ? "Editar fornecedor" : "Novo fornecedor"}
      descricao="Os campos com * são obrigatórios."
      largura="lg"
      rodape={
        <>
          <Botao variante="secundario" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao type="submit" form="form-fornecedor">
            Guardar fornecedor
          </Botao>
        </>
      }
    >
      <form id="form-fornecedor" onSubmit={submeter} noValidate className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Nome ou denominação social" obrigatorio erro={erros.nome} className="sm:col-span-2">
          {(p) => <Entrada {...p} value={f.nome} onChange={(e) => mudar("nome", e.target.value)} data-autofocus />}
        </Campo>
        <Campo rotulo="NIF" erro={erros.nif}>
          {(p) => <Entrada {...p} value={f.nif} onChange={(e) => mudar("nif", e.target.value)} />}
        </Campo>
        <Campo rotulo="Contacto telefónico">
          {(p) => <Entrada {...p} type="tel" value={f.telefone} onChange={(e) => mudar("telefone", e.target.value)} placeholder="+244 9XX XXX XXX" />}
        </Campo>
        <Campo rotulo="E-mail" erro={erros.email}>
          {(p) => <Entrada {...p} type="email" value={f.email} onChange={(e) => mudar("email", e.target.value)} />}
        </Campo>
        <Campo rotulo="Pessoa de contacto">
          {(p) => <Entrada {...p} value={f.contacto} onChange={(e) => mudar("contacto", e.target.value)} />}
        </Campo>
        <Campo rotulo="Endereço" className="sm:col-span-2">
          {(p) => <Entrada {...p} value={f.endereco} onChange={(e) => mudar("endereco", e.target.value)} />}
        </Campo>
      </form>
    </Modal>
  );
}

function ModalDetalhe({ db, fornecedor, aoFechar, aoEditar }: { db: BaseDados; fornecedor: Fornecedor; aoFechar: () => void; aoEditar: () => void }) {
  const produtos = db.produtos.filter((p) => p.fornecedorId === fornecedor.id);
  const compras = db.compras.filter((c) => c.fornecedorId === fornecedor.id).sort((a, b) => b.data.localeCompare(a.data));
  const totalRecebido = compras.filter((c) => c.estado === "recebida").reduce((s, c) => s + c.total, 0);
  const totalPendente = compras.filter((c) => c.estado === "pendente").reduce((s, c) => s + c.total, 0);

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={fornecedor.nome}
      largura="xl"
      rodape={
        <>
          <Botao variante="secundario" onClick={aoFechar}>
            Fechar
          </Botao>
          <Botao onClick={aoEditar}>
            <Pencil className="h-4 w-4" /> Editar fornecedor
          </Botao>
        </>
      }
    >
      <div className="space-y-5">
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <Info rotulo="NIF" valor={fornecedor.nif} />
          <Info rotulo="Pessoa de contacto" valor={fornecedor.contacto} />
          <Info rotulo="Telefone" valor={fornecedor.telefone} />
          <Info rotulo="E-mail" valor={fornecedor.email} />
          <div className="sm:col-span-2">
            <Info rotulo="Endereço" valor={fornecedor.endereco} />
          </div>
        </dl>

        <div className="grid gap-3 sm:grid-cols-3">
          <Indicador rotulo="Compras recebidas" valor={kz(totalRecebido)} detalhe={`${compras.filter((c) => c.estado === "recebida").length} compra(s)`} icone={<Building2 className="h-5 w-5" />} />
          <Indicador rotulo="Compras pendentes" valor={kz(totalPendente)} detalhe={`${compras.filter((c) => c.estado === "pendente").length} compra(s)`} icone={<Building2 className="h-5 w-5" />} tom={totalPendente > 0 ? "amarelo" : "cinza"} />
          <Indicador rotulo="Produtos fornecidos" valor={String(produtos.length)} icone={<Building2 className="h-5 w-5" />} tom="azul" />
        </div>

        <Seccao titulo="Produtos fornecidos" vazio="Nenhum produto tem este fornecedor como principal." vazia={produtos.length === 0}>
          <Tabela>
            <TCabecalho>
              <tr>
                <TH>Produto</TH>
                <TH>Categoria</TH>
                <TH direita>Custo</TH>
                <TH direita>Stock</TH>
                <TH>Estado</TH>
              </tr>
            </TCabecalho>
            <TCorpo>
              {produtos.map((p) => {
                const e = estadoStock(p);
                return (
                  <TR key={p.id}>
                    <TD>
                      {p.nome} <span className="text-xs text-slate-400">({p.codigo})</span>
                    </TD>
                    <TD>{nomeCategoria(db, p.categoriaId)}</TD>
                    <TD direita>{kz(p.custo)}</TD>
                    <TD direita>{p.stock}</TD>
                    <TD>
                      <Distintivo tom={e === "ok" ? "verde" : e === "baixo" ? "amarelo" : "vermelho"}>{e === "ok" ? "Normal" : e === "baixo" ? "Stock baixo" : "Esgotado"}</Distintivo>
                    </TD>
                  </TR>
                );
              })}
            </TCorpo>
          </Tabela>
        </Seccao>

        <Seccao titulo="Histórico de compras" vazio="Ainda não foram feitas compras a este fornecedor." vazia={compras.length === 0}>
          <Tabela>
            <TCabecalho>
              <tr>
                <TH>Compra</TH>
                <TH>Data</TH>
                <TH>Referência</TH>
                <TH>Estado</TH>
                <TH direita>Total</TH>
              </tr>
            </TCabecalho>
            <TCorpo>
              {compras.map((c) => (
                <TR key={c.id}>
                  <TD className="font-medium">{c.numero}</TD>
                  <TD>{dataCurta(c.data)}</TD>
                  <TD>{c.referencia || "—"}</TD>
                  <TD>
                    <Distintivo tom={tomEstadoCompra[c.estado]}>{nomeEstadoCompra[c.estado]}</Distintivo>
                  </TD>
                  <TD direita>{kz(c.total)}</TD>
                </TR>
              ))}
            </TCorpo>
          </Tabela>
        </Seccao>
      </div>
    </Modal>
  );
}

function Seccao({ titulo, vazio, vazia, children }: { titulo: string; vazio: string; vazia: boolean; children: ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-slate-900">{titulo}</h3>
      {vazia ? <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">{vazio}</p> : <div className="rounded-lg border border-slate-200">{children}</div>}
    </div>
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
