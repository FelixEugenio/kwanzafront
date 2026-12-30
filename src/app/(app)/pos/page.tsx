"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  Ban,
  Banknote,
  CreditCard,
  FileText,
  Hash,
  Landmark,
  Layers,
  Minus,
  Pause,
  Percent,
  Plus,
  Printer,
  QrCode,
  ScanBarcode,
  ShoppingCart,
  Trash2,
  User,
  X,
} from "lucide-react";
import { useStore, type EntradaVenda } from "@/store/StoreProvider";
import { useToast } from "@/components/ui/Toast";
import { Aviso, Botao, Cartao, CabecalhoPagina, CampoPesquisa, ConfirmarAcao, Distintivo, Entrada, EstadoVazio, Seleccao } from "@/components/ui";
import { CobrancaExpressModal } from "@/components/pos/CobrancaExpressModal";
import { ClienteModal, DescontoModal, ResumoVendaModal, SuspensasModal, type TipoDesconto } from "@/components/pos/modais";
import { abrirImpressao } from "@/components/documentos/DocumentoImpressao";
import { cn } from "@/lib/cn";
import { ehExpress, METODOS_PAGAMENTO } from "@/lib/constants";
import { lerNumero } from "@/lib/csv";
import { arredondar, kz, normalizar } from "@/lib/format";
import { estadoStock, nomeCliente, sessaoAberta } from "@/lib/selectors";
import type { Documento, MetodoPagamento, Pagamento, Produto } from "@/lib/types";
import type { CanalExpress } from "@/services/multicaixa";
import { modoApi } from "@/services/api/config";

interface ItemCarrinho {
  produtoId: string;
  qtd: number;
}
interface LinhaMista {
  id: string;
  metodo: MetodoPagamento;
  valor: string;
  conf?: Pagamento;
}
type MetodoUI = MetodoPagamento | "Misto";

const num = (s: string): number => {
  const n = lerNumero(s);
  return Number.isFinite(n) ? n : 0;
};
const txt = (n: number) => String(arredondar(n)).replace(".", ",");
const canalDe = (m: MetodoPagamento): CanalExpress => (m === "Multicaixa Express (QR)" ? "qr" : "referencia");
const mesmoValor = (a: number, b: number) => Math.abs(a - b) < 0.01;

const OPCOES_METODO: { id: MetodoUI; rotulo: string; icone: typeof Banknote }[] = [
  { id: "Dinheiro", rotulo: "Dinheiro", icone: Banknote },
  { id: "Transferência bancária", rotulo: "Transferência", icone: Landmark },
  { id: "Multicaixa", rotulo: "Multicaixa", icone: CreditCard },
  { id: "Multicaixa Express (QR)", rotulo: "Express QR", icone: QrCode },
  { id: "Multicaixa Express (Referência)", rotulo: "Express Ref.", icone: Hash },
  { id: "Misto", rotulo: "Misto", icone: Layers },
];

export default function PaginaPOS() {
  const store = useStore();
  const { db, pode } = store;
  const toast = useToast();

  const [pesquisa, setPesquisa] = useState("");
  const [categoria, setCategoria] = useState("todas");
  const [carrinho, setCarrinho] = useState<ItemCarrinho[]>([]);
  const [clienteId, setClienteId] = useState<string | null>(null);
  const [descontoTipo, setDescontoTipo] = useState<TipoDesconto>("kz");
  const [descontoValor, setDescontoValor] = useState("");
  const [autorizado, setAutorizado] = useState(false);
  const [pinDigitado, setPinDigitado] = useState("");
  const [metodo, setMetodo] = useState<MetodoUI>("Dinheiro");
  const [recebido, setRecebido] = useState("");
  const [linhasMistas, setLinhasMistas] = useState<LinhaMista[]>([]);
  const [confUnico, setConfUnico] = useState<Pagamento | null>(null);
  const [ultimoDoc, setUltimoDoc] = useState<Documento | null>(null);
  const [resumo, setResumo] = useState<Documento | null>(null);

  const [express, setExpress] = useState<{ chave: string; canal: CanalExpress; valor: number } | null>(null);
  const [modalCliente, setModalCliente] = useState(false);
  const [modalDesconto, setModalDesconto] = useState(false);
  const [modalSuspensas, setModalSuspensas] = useState(false);
  const [confirmarLimpar, setConfirmarLimpar] = useState(false);
  const [confirmarCancelar, setConfirmarCancelar] = useState(false);
  const [recuperarPendente, setRecuperarPendente] = useState<string | null>(null);

  const refPesq = useRef<HTMLInputElement>(null);
  const refCarrinho = useRef<HTMLDivElement>(null);
  const finalizarRef = useRef<(tipo: "fatura-recibo" | "fatura") => void>(() => {});

  const permitido = db.config.stockNegativo;
  const expressAtivo = db.config.multicaixaModo !== "desativado";
  const sessao = sessaoAberta(db);
  const produtosPorId = useMemo(() => new Map(db.produtos.map((p) => [p.id, p])), [db.produtos]);

  const linhas = useMemo(
    () =>
      carrinho.flatMap((item) => {
        const produto = produtosPorId.get(item.produtoId);
        return produto ? [{ item, produto }] : [];
      }),
    [carrinho, produtosPorId],
  );
  const bruto = arredondar(linhas.reduce((s, l) => s + l.produto.preco * l.item.qtd, 0));
  const descontoKz = useMemo(() => {
    const v = num(descontoValor);
    if (v <= 0 || bruto <= 0) return 0;
    const d = descontoTipo === "kz" ? v : (bruto * Math.min(v, 100)) / 100;
    return arredondar(Math.min(d, bruto));
  }, [descontoValor, descontoTipo, bruto]);
  const total = arredondar(bruto - descontoKz);
  const nUnidades = linhas.reduce((s, l) => s + l.item.qtd, 0);

  // Se o carrinho ficar vazio, limpa o desconto.
  useEffect(() => {
    if (carrinho.length === 0) {
      setDescontoValor("");
      setAutorizado(false);
    }
  }, [carrinho.length]);

  const visiveis = useMemo(() => {
    const t = normalizar(pesquisa.trim());
    return db.produtos.filter(
      (p) =>
        p.ativo &&
        (categoria === "todas" || p.categoriaId === categoria) &&
        (!t || normalizar(p.nome).includes(t) || p.codigo.toLowerCase().includes(t) || p.barras.includes(t) || normalizar(p.marca).includes(t)),
    );
  }, [db.produtos, categoria, pesquisa]);

  const modalAberto =
    !!express || modalCliente || modalDesconto || modalSuspensas || confirmarLimpar || confirmarCancelar || recuperarPendente !== null || !!resumo;

  useEffect(() => {
    refPesq.current?.focus();
  }, []);

  useEffect(() => {
    const aoTecla = (e: globalThis.KeyboardEvent) => {
      if (modalAberto) return;
      if (e.key === "F2") {
        e.preventDefault();
        refPesq.current?.focus();
        refPesq.current?.select();
      } else if (e.key === "F9") {
        e.preventDefault();
        finalizarRef.current("fatura-recibo");
      }
    };
    window.addEventListener("keydown", aoTecla);
    return () => window.removeEventListener("keydown", aoTecla);
  }, [modalAberto]);

  /* ----------------------------- Carrinho ----------------------------- */
  const adicionar = (p: Produto, qtd = 1): boolean => {
    if (!p.ativo) {
      toast.aviso(`O produto «${p.nome}» está inativo.`);
      return false;
    }
    const atual = carrinho.find((i) => i.produtoId === p.id)?.qtd ?? 0;
    if (!permitido && atual + qtd > p.stock) {
      toast.aviso(p.stock <= 0 ? `«${p.nome}» está esgotado.` : `Stock insuficiente de «${p.nome}» (disponível: ${p.stock}).`);
      return false;
    }
    setCarrinho((c) => (c.some((i) => i.produtoId === p.id) ? c.map((i) => (i.produtoId === p.id ? { ...i, qtd: i.qtd + qtd } : i)) : [...c, { produtoId: p.id, qtd }]));
    return true;
  };

  const definirQtd = (p: Produto, nova: number) => {
    if (!(nova >= 1)) return;
    let q = Math.floor(nova);
    if (!permitido && q > p.stock) {
      toast.aviso(`Stock insuficiente de «${p.nome}» (disponível: ${p.stock}).`);
      q = p.stock;
    }
    if (q < 1) return;
    setCarrinho((c) => c.map((i) => (i.produtoId === p.id ? { ...i, qtd: q } : i)));
  };

  const remover = (id: string) => setCarrinho((c) => c.filter((i) => i.produtoId !== id));

  const resetVenda = () => {
    setCarrinho([]);
    setClienteId(null);
    setDescontoValor("");
    setDescontoTipo("kz");
    setAutorizado(false);
    setMetodo("Dinheiro");
    setRecebido("");
    setLinhasMistas([]);
    setConfUnico(null);
    setTimeout(() => refPesq.current?.focus(), 50);
  };

  const aoTeclaPesquisa = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Enter") return;
    const t = pesquisa.trim();
    if (!t) return;
    const exato = db.produtos.find((p) => p.ativo && (p.barras === t || p.codigo.toLowerCase() === t.toLowerCase()));
    const alvo = exato ?? (visiveis.length === 1 ? visiveis[0] : undefined);
    if (!alvo) {
      toast.aviso(`Nenhum produto único encontrado para «${t}». Refine a pesquisa ou leia o código de barras.`);
      return;
    }
    if (adicionar(alvo)) setPesquisa("");
  };

  const simularLeitura = () => {
    const candidatos = db.produtos.filter((p) => p.ativo && (permitido || p.stock > 0));
    if (candidatos.length === 0) {
      toast.aviso("Não há produtos com stock para simular a leitura.");
      return;
    }
    const p = candidatos[Math.floor(Math.random() * candidatos.length)];
    if (adicionar(p)) toast.info(`Leitura simulada: ${p.nome} (${p.barras}).`);
    refPesq.current?.focus();
  };

  /* ----------------------------- Suspender / recuperar ----------------------------- */
  const suspender = () => {
    const r = store.suspenderVenda({ clienteId, itens: carrinho, desconto: descontoKz });
    if (!r.ok) return toast.erro(r.erro);
    toast.sucesso("Venda suspensa. Pode recuperá-la quando quiser.");
    resetVenda();
  };

  const executarRecuperar = (id: string) => {
    const r = store.recuperarVenda(id);
    if (!r.ok) return toast.erro(r.erro);
    let ajustado = false;
    const itens = r.dados.itens.flatMap((i) => {
      const p = produtosPorId.get(i.produtoId);
      if (!p || !p.ativo) {
        ajustado = true;
        return [];
      }
      const q = permitido ? i.qtd : Math.min(i.qtd, p.stock);
      if (q !== i.qtd) ajustado = true;
      return q > 0 ? [{ produtoId: p.id, qtd: q }] : [];
    });
    setCarrinho(itens);
    setClienteId(r.dados.clienteId);
    setDescontoTipo("kz");
    setDescontoValor(r.dados.desconto > 0 ? txt(r.dados.desconto) : "");
    setAutorizado(r.dados.desconto > 0);
    setConfUnico(null);
    setLinhasMistas([]);
    setModalSuspensas(false);
    if (ajustado) toast.aviso("Alguns itens foram ajustados ou removidos por falta de stock ou por estarem inativos.");
    else toast.sucesso("Venda recuperada.");
  };

  const recuperar = (id: string) => {
    if (carrinho.length > 0) setRecuperarPendente(id);
    else executarRecuperar(id);
  };

  /* ----------------------------- Pagamentos ----------------------------- */
  const confUnicoValida = !!confUnico && confUnico.metodo === metodo && mesmoValor(confUnico.valor, total);

  const prep = ((): { ok: true; pagamentos: Pagamento[]; recebido: number } | { ok: false; erro: string } => {
    if (total <= 0) return { ok: false, erro: "O total da venda tem de ser superior a zero." };
    if (metodo === "Misto") {
      if (linhasMistas.length < 2) return { ok: false, erro: "No pagamento misto adicione pelo menos dois métodos." };
      const pagamentos: Pagamento[] = [];
      for (const l of linhasMistas) {
        const v = num(l.valor);
        if (v <= 0) return { ok: false, erro: "Indique o valor de todas as parcelas do pagamento misto." };
        if (ehExpress(l.metodo)) {
          if (!l.conf || l.conf.metodo !== l.metodo || !mesmoValor(l.conf.valor, v))
            return { ok: false, erro: `Confirme o pagamento ${l.metodo} (gere a cobrança e aguarde a confirmação).` };
          pagamentos.push(l.conf);
        } else {
          pagamentos.push({ metodo: l.metodo, valor: arredondar(v) });
        }
      }
      const soma = arredondar(pagamentos.reduce((s, p) => s + p.valor, 0));
      if (!mesmoValor(soma, total)) return { ok: false, erro: "A soma das parcelas não corresponde ao total da venda." };
      return { ok: true, pagamentos, recebido: total };
    }
    if (ehExpress(metodo)) {
      if (!confUnicoValida || !confUnico) return { ok: false, erro: `Gere a cobrança ${metodo} e aguarde a confirmação do pagamento.` };
      return { ok: true, pagamentos: [confUnico], recebido: total };
    }
    if (metodo === "Dinheiro") {
      const r = recebido.trim() === "" ? total : num(recebido);
      if (r + 0.009 < total) return { ok: false, erro: "O valor recebido é inferior ao total." };
      return { ok: true, pagamentos: [{ metodo, valor: total }], recebido: arredondar(r) };
    }
    return { ok: true, pagamentos: [{ metodo, valor: total }], recebido: total };
  })();

  const troco = metodo === "Dinheiro" && prep.ok ? arredondar(prep.recebido - total) : 0;
  const somaMista = arredondar(linhasMistas.reduce((s, l) => s + num(l.valor), 0));
  const restanteMisto = arredondar(total - somaMista);

  const abrirExpress = (chave: string, m: MetodoPagamento, valor: number) => {
    if (!expressAtivo) return toast.aviso("O Multicaixa Express está desativado nas Configurações.");
    if (!(valor > 0)) return toast.aviso("Indique primeiro o valor a cobrar.");
    setExpress({ chave, canal: canalDe(m), valor });
  };

  const aoConfirmarExpress = (p: Pagamento) => {
    if (!express) return;
    if (express.chave === "unico") setConfUnico(p);
    else setLinhasMistas((ls) => ls.map((l) => (l.id === express.chave ? { ...l, conf: p } : l)));
    setExpress(null);
    toast.sucesso("Pagamento Multicaixa Express confirmado.");
  };

  const escolherMetodo = (m: MetodoUI) => {
    if (m !== "Misto" && ehExpress(m) && !expressAtivo) {
      toast.aviso("O Multicaixa Express está desativado. Ative-o (modo de simulação) em Configurações.");
      return;
    }
    setMetodo(m);
    if (m === "Misto" && linhasMistas.length === 0) {
      setLinhasMistas([
        { id: "m1", metodo: "Dinheiro", valor: "" },
        { id: "m2", metodo: "Multicaixa", valor: "" },
      ]);
    }
  };

  const adicionarLinhaMista = () =>
    setLinhasMistas((ls) => [...ls, { id: `m${Date.now()}`, metodo: "Dinheiro", valor: restanteMisto > 0 ? txt(restanteMisto) : "" }]);

  /* ----------------------------- Finalizar ----------------------------- */
  const finalizar = async (tipo: "fatura-recibo" | "fatura") => {
    if (linhas.length === 0) return toast.erro("O carrinho está vazio. Adicione produtos antes de finalizar.");
    if (!sessao) return toast.erro("A caixa está fechada. Abra a caixa antes de registar vendas.");
    for (const l of linhas) {
      if (!permitido && l.item.qtd > l.produto.stock) return toast.erro(`Stock insuficiente de «${l.produto.nome}» (disponível: ${l.produto.stock}).`);
    }
    let pagamentos: Pagamento[] = [];
    let valorRecebido = total;
    if (tipo === "fatura") {
      if (!clienteId) return toast.erro("Para emitir uma fatura a prazo selecione um cliente identificado.");
    } else {
      if (!prep.ok) return toast.erro(prep.erro);
      pagamentos = prep.pagamentos;
      valorRecebido = prep.recebido;
    }
    const payload: EntradaVenda = {
      itens: carrinho.map((i) => ({ produtoId: i.produtoId, qtd: i.qtd })),
      clienteId,
      desconto: descontoKz,
      tipo,
      pagamentos,
      recebido: valorRecebido,
      descontoAutorizado: autorizado,
      pinGerente: pinDigitado || undefined,
    };
    const r = await store.finalizarVenda(payload);
    if (!r.ok) return toast.erro(r.erro);
    setUltimoDoc(r.dados);
    setResumo(r.dados);
    resetVenda();
  };
  finalizarRef.current = finalizar;

  /* ----------------------------- Render ----------------------------- */
  const descontoPermitidoDireto = pode("descontos.aplicar");
  const suspensas = db.suspensas;

  return (
    <div>
      <CabecalhoPagina
        titulo="Ponto de Venda"
        descricao="Atalhos: F2 pesquisar · Enter lê código de barras · F9 finalizar venda"
        acoes={
          <Botao variante="secundario" onClick={() => setModalSuspensas(true)}>
            <Pause className="h-4 w-4" /> Vendas suspensas
            {suspensas.length > 0 && <Distintivo tom="amarelo">{suspensas.length}</Distintivo>}
          </Botao>
        }
      />

      {!sessao && (
        <div className="mb-4">
          <Aviso tom="amarelo" titulo="A caixa está fechada">
            Não é possível registar vendas.{" "}
            <Link href="/caixa" className="font-semibold underline">
              Abrir a caixa
            </Link>
            .
          </Aviso>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
        {/* ---------------- Produtos ---------------- */}
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap gap-2">
            <div className="min-w-0 flex-1" onKeyDown={aoTeclaPesquisa}>
              <CampoPesquisa
                inputRef={refPesq}
                valor={pesquisa}
                aoMudar={setPesquisa}
                placeholder="Nome, referência ou código de barras (Enter para ler)"
                rotulo="Pesquisar produto ou ler código de barras"
              />
            </div>
            <Botao variante="secundario" onClick={simularLeitura}>
              <ScanBarcode className="h-4 w-4" /> Simular leitura
            </Botao>
          </div>

          <div role="group" aria-label="Filtrar por categoria" className="flex gap-2 overflow-x-auto pb-1">
            {[{ id: "todas", nome: "Todas" }, ...db.categorias.map((c) => ({ id: c.id, nome: c.nome }))].map((c) => (
              <button
                key={c.id}
                onClick={() => setCategoria(c.id)}
                aria-pressed={categoria === c.id}
                className={cn(
                  "whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
                  categoria === c.id ? "border-brand-700 bg-brand-700 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
                )}
              >
                {c.nome}
              </button>
            ))}
          </div>

          {visiveis.length === 0 ? (
            <Cartao>
              <EstadoVazio titulo="Nenhum produto encontrado" descricao="Altere a pesquisa ou a categoria, ou registe novos produtos no módulo Produtos." />
            </Cartao>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {visiveis.map((p) => {
                const est = estadoStock(p);
                const esgotado = p.stock <= 0 && !permitido;
                const cat = db.categorias.find((c) => c.id === p.categoriaId);
                const noCarrinho = carrinho.find((i) => i.produtoId === p.id)?.qtd ?? 0;
                return (
                  <li key={p.id}>
                    <button
                      onClick={() => {
                        adicionar(p);
                        refPesq.current?.focus();
                      }}
                      disabled={esgotado}
                      aria-label={`Adicionar ${p.nome}, ${kz(p.preco)}, stock ${p.stock}`}
                      className={cn(
                        "relative flex h-full w-full flex-col justify-between gap-2 rounded-xl border bg-white p-3 text-left shadow-card transition",
                        esgotado ? "cursor-not-allowed border-slate-200 opacity-50" : "border-slate-200 hover:border-brand-400 hover:shadow-pop active:scale-[0.98]",
                      )}
                    >
                      {noCarrinho > 0 && (
                        <span className="absolute right-2 top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-brand-700 px-1.5 text-xs font-bold text-white">{noCarrinho}</span>
                      )}
                      <div>
                        <span className="mb-1 inline-block h-1.5 w-8 rounded-full" style={{ backgroundColor: cat?.cor ?? "#94a3b8" }} aria-hidden />
                        <p className="line-clamp-2 text-sm font-semibold leading-snug text-slate-900">{p.nome}</p>
                        <p className="text-xs text-slate-500">{p.codigo}</p>
                      </div>
                      <div className="flex items-end justify-between gap-2">
                        <p className="text-base font-bold tabular-nums text-brand-800">{kz(p.preco)}</p>
                        {est === "esgotado" ? (
                          <Distintivo tom="vermelho">Esgotado</Distintivo>
                        ) : est === "baixo" ? (
                          <Distintivo tom="amarelo">Stock {p.stock}</Distintivo>
                        ) : (
                          <Distintivo tom="cinza">Stock {p.stock}</Distintivo>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* ---------------- Carrinho ---------------- */}
        <div ref={refCarrinho} className="lg:sticky lg:top-20 lg:self-start">
          <Cartao className="flex flex-col lg:max-h-[calc(100vh-6.5rem)]">
            <header className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <ShoppingCart className="h-4 w-4 text-brand-700" aria-hidden /> Carrinho
                {nUnidades > 0 && <Distintivo tom="verde">{nUnidades} un</Distintivo>}
              </h2>
              <button
                onClick={() => setModalCliente(true)}
                className="flex max-w-[60%] items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50"
                aria-label={`Cliente: ${nomeCliente(db, clienteId)}. Alterar cliente`}
              >
                <User className="h-3.5 w-3.5 shrink-0" aria-hidden />
                <span className="truncate">{nomeCliente(db, clienteId)}</span>
              </button>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto">
              {linhas.length === 0 ? (
                <EstadoVazio
                  icone={<ShoppingCart className="h-6 w-6" aria-hidden />}
                  titulo="Carrinho vazio"
                  descricao="Toque num produto, pesquise pelo nome ou leia um código de barras para começar a venda."
                />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {linhas.map(({ item, produto }) => (
                    <li key={produto.id} className="px-4 py-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">{produto.nome}</p>
                          <p className="text-xs text-slate-500">{kz(produto.preco)} / {produto.unidade}</p>
                        </div>
                        <button onClick={() => remover(produto.id)} aria-label={`Remover ${produto.nome} do carrinho`} className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600">
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => definirQtd(produto, item.qtd - 1)}
                            disabled={item.qtd <= 1}
                            aria-label={`Diminuir quantidade de ${produto.nome}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 hover:bg-slate-50 disabled:opacity-40"
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            value={item.qtd}
                            onChange={(e) => definirQtd(produto, parseInt(e.target.value, 10))}
                            aria-label={`Quantidade de ${produto.nome}`}
                            className="h-8 w-14 rounded-lg border border-slate-300 text-center text-sm tabular-nums"
                          />
                          <button
                            onClick={() => definirQtd(produto, item.qtd + 1)}
                            aria-label={`Aumentar quantidade de ${produto.nome}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 hover:bg-slate-50"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                        <p className="text-sm font-semibold tabular-nums">{kz(produto.preco * item.qtd)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {linhas.length > 0 && (
              <div className="space-y-3 border-t border-slate-100 px-4 py-3">
                {/* Totais */}
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span className="tabular-nums">{kz(bruto)}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <button onClick={() => setModalDesconto(true)} className="flex items-center gap-1 font-medium text-brand-700 hover:underline">
                      <Percent className="h-3.5 w-3.5" aria-hidden /> {descontoKz > 0 ? "Alterar desconto" : "Aplicar desconto"}
                    </button>
                    <span className="tabular-nums text-red-600">{descontoKz > 0 ? `-${kz(descontoKz)}` : kz(0)}</span>
                  </div>
                  <div className="flex items-baseline justify-between border-t border-slate-200 pt-2">
                    <span className="text-base font-semibold">Total</span>
                    <span className="text-2xl font-bold tabular-nums text-brand-900">{kz(total)}</span>
                  </div>
                </div>

                {/* Método de pagamento */}
                <div>
                  <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Pagamento</p>
                  <div role="group" aria-label="Método de pagamento" className="grid grid-cols-3 gap-1.5">
                    {OPCOES_METODO.map((o) => {
                      const Icone = o.icone;
                      const bloqueado = o.id !== "Misto" && ehExpress(o.id) && !expressAtivo;
                      return (
                        <button
                          key={o.id}
                          onClick={() => escolherMetodo(o.id)}
                          aria-pressed={metodo === o.id}
                          title={bloqueado ? "Multicaixa Express desativado nas Configurações" : undefined}
                          className={cn(
                            "flex flex-col items-center gap-0.5 rounded-lg border px-1 py-2 text-xs font-medium transition-colors",
                            metodo === o.id ? "border-brand-700 bg-brand-50 text-brand-800" : "border-slate-300 text-slate-700 hover:bg-slate-50",
                            bloqueado && "opacity-50",
                          )}
                        >
                          <Icone className="h-4 w-4" aria-hidden />
                          {o.rotulo}
                        </button>
                      );
                    })}
                  </div>

                  {metodo === "Dinheiro" && (
                    <div className="mt-2 space-y-2">
                      <Entrada
                        inputMode="decimal"
                        aria-label="Valor recebido em Kz"
                        placeholder="Valor recebido (vazio = valor exato)"
                        value={recebido}
                        onChange={(e) => setRecebido(e.target.value)}
                        className="text-right"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        <Botao tamanho="sm" variante="secundario" onClick={() => setRecebido(txt(total))}>
                          Exato
                        </Botao>
                        {[1000, 2000, 5000, 10000, 20000]
                          .filter((v) => v >= total)
                          .slice(0, 3)
                          .map((v) => (
                            <Botao key={v} tamanho="sm" variante="secundario" onClick={() => setRecebido(String(v))}>
                              {kz(v, 0)}
                            </Botao>
                          ))}
                      </div>
                      <div className={cn("flex items-baseline justify-between rounded-lg px-3 py-2", prep.ok ? "bg-brand-50" : "bg-red-50")}>
                        <span className="text-sm font-medium">Troco</span>
                        <span className={cn("text-lg font-bold tabular-nums", prep.ok ? "text-brand-800" : "text-red-700")}>
                          {prep.ok ? kz(troco) : "Valor insuficiente"}
                        </span>
                      </div>
                    </div>
                  )}

                  {metodo !== "Misto" && ehExpress(metodo) && (
                    <div className="mt-2">
                      {confUnicoValida ? (
                        <div className="flex items-center justify-between gap-2 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">
                          <span>
                            Pagamento confirmado{confUnico?.origemGateway === "simulado" ? " (simulação)" : ""}
                          </span>
                          <button onClick={() => setConfUnico(null)} className="text-xs font-medium underline">
                            Anular
                          </button>
                        </div>
                      ) : (
                        <>
                          {confUnico && <p className="mb-1 text-xs text-amber-800">O valor mudou: gere uma nova cobrança.</p>}
                          <Botao className="w-full" variante="secundario" onClick={() => abrirExpress("unico", metodo, total)}>
                            {canalDe(metodo) === "qr" ? <QrCode className="h-4 w-4" /> : <Hash className="h-4 w-4" />} Gerar cobrança {metodo === "Multicaixa Express (QR)" ? "QR" : "por referência"}
                          </Botao>
                        </>
                      )}
                    </div>
                  )}

                  {metodo === "Misto" && (
                    <div className="mt-2 space-y-2">
                      {linhasMistas.map((l, idx) => {
                        const v = num(l.valor);
                        const confOk = !!l.conf && l.conf.metodo === l.metodo && mesmoValor(l.conf.valor, v);
                        return (
                          <div key={l.id} className="space-y-1.5 rounded-lg border border-slate-200 p-2">
                            <div className="flex gap-1.5">
                              <Seleccao
                                aria-label={`Método da parcela ${idx + 1}`}
                                value={l.metodo}
                                onChange={(e) => {
                                  const m = e.target.value as MetodoPagamento;
                                  setLinhasMistas((ls) => ls.map((x) => (x.id === l.id ? { ...x, metodo: m, conf: undefined } : x)));
                                }}
                                className="min-w-0 flex-1 text-xs"
                              >
                                {METODOS_PAGAMENTO.filter((m) => expressAtivo || !ehExpress(m)).map((m) => (
                                  <option key={m} value={m}>
                                    {m}
                                  </option>
                                ))}
                              </Seleccao>
                              <Entrada
                                inputMode="decimal"
                                aria-label={`Valor da parcela ${idx + 1} em Kz`}
                                placeholder="Valor"
                                value={l.valor}
                                onChange={(e) => setLinhasMistas((ls) => ls.map((x) => (x.id === l.id ? { ...x, valor: e.target.value } : x)))}
                                className="w-28 text-right"
                              />
                              {linhasMistas.length > 2 && (
                                <button
                                  onClick={() => setLinhasMistas((ls) => ls.filter((x) => x.id !== l.id))}
                                  aria-label={`Remover parcela ${idx + 1}`}
                                  className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                            {ehExpress(l.metodo) &&
                              (confOk ? (
                                <p className="text-xs font-medium text-green-700">Pagamento confirmado{l.conf?.origemGateway === "simulado" ? " (simulação)" : ""}</p>
                              ) : (
                                <Botao tamanho="sm" variante="secundario" onClick={() => abrirExpress(l.id, l.metodo, v)}>
                                  Gerar cobrança
                                </Botao>
                              ))}
                          </div>
                        );
                      })}
                      <div className="flex items-center justify-between">
                        <Botao tamanho="sm" variante="secundario" onClick={adicionarLinhaMista}>
                          <Plus className="h-3.5 w-3.5" /> Adicionar método
                        </Botao>
                        <span className={cn("text-sm font-semibold tabular-nums", mesmoValor(restanteMisto, 0) ? "text-green-700" : "text-red-600")}>
                          {mesmoValor(restanteMisto, 0) ? "Soma correta" : restanteMisto > 0 ? `Falta ${kz(restanteMisto)}` : `Excede ${kz(-restanteMisto)}`}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {!prep.ok && metodo !== "Dinheiro" && <p className="text-xs text-red-600">{prep.erro}</p>}

                <Botao
                  tamanho="lg"
                  className="w-full bg-green-600 hover:bg-green-700"
                  onClick={() => finalizar("fatura-recibo")}
                  disabled={!sessao}
                >
                  Finalizar venda (F9) · {kz(total)}
                </Botao>
              </div>
            )}

            {/* Ações secundárias */}
            <div className="grid grid-cols-2 gap-2 border-t border-slate-100 px-4 py-3">
              <Botao tamanho="sm" variante="secundario" onClick={suspender} disabled={linhas.length === 0}>
                <Pause className="h-3.5 w-3.5" /> Suspender venda
              </Botao>
              <Botao tamanho="sm" variante="secundario" onClick={() => setModalSuspensas(true)}>
                Recuperar venda{suspensas.length > 0 ? ` (${suspensas.length})` : ""}
              </Botao>
              <Botao tamanho="sm" variante="secundario" onClick={() => setConfirmarLimpar(true)} disabled={linhas.length === 0}>
                <Trash2 className="h-3.5 w-3.5" /> Limpar carrinho
              </Botao>
              <Botao
                tamanho="sm"
                variante="perigo"
                onClick={() => setConfirmarCancelar(true)}
                disabled={linhas.length === 0 && clienteId === null}
              >
                <Ban className="h-3.5 w-3.5" /> Cancelar venda
              </Botao>
              <Botao
                tamanho="sm"
                variante="secundario"
                onClick={() => finalizar("fatura")}
                disabled={linhas.length === 0 || !sessao}
                title="Fatura a prazo: exige cliente identificado"
              >
                <FileText className="h-3.5 w-3.5" /> Emitir fatura
              </Botao>
              <Botao
                tamanho="sm"
                variante="secundario"
                onClick={() => ultimoDoc && abrirImpressao(ultimoDoc.id, ultimoDoc.tipo === "fatura" ? "a4" : "termico")}
                disabled={!ultimoDoc}
                title={ultimoDoc ? undefined : "Disponível depois de concluir uma venda"}
              >
                <Printer className="h-3.5 w-3.5" /> Imprimir recibo
              </Botao>
            </div>
          </Cartao>
        </div>
      </div>

      {/* Barra fixa em ecrãs pequenos */}
      {linhas.length > 0 && (
        <div className="nao-imprimir fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3 shadow-pop lg:hidden">
          <div>
            <p className="text-xs text-slate-500">{nUnidades} un no carrinho</p>
            <p className="text-lg font-bold tabular-nums">{kz(total)}</p>
          </div>
          <Botao onClick={() => refCarrinho.current?.scrollIntoView({ behavior: "smooth", block: "start" })}>Ver carrinho e pagar</Botao>
        </div>
      )}
      {linhas.length > 0 && <div className="h-16 lg:hidden" aria-hidden />}

      {/* Modais */}
      <CobrancaExpressModal
        aberto={!!express}
        canal={express?.canal ?? "qr"}
        valor={express?.valor ?? 0}
        descricao={`Venda em ${db.config.nomeComercial}`}
        aoConfirmar={aoConfirmarExpress}
        aoFechar={() => setExpress(null)}
      />
      <ClienteModal aberto={modalCliente} aoFechar={() => setModalCliente(false)} clientes={db.clientes} selecionado={clienteId} aoEscolher={setClienteId} />
      <DescontoModal
        aberto={modalDesconto}
        aoFechar={() => setModalDesconto(false)}
        podeDireto={descontoPermitidoDireto}
        autorizado={autorizado}
        pin={db.config.pinGerente}
        pinNoServidor={modoApi}
        aoAutorizar={(pin) => {
          setAutorizado(true);
          setPinDigitado(pin);
        }}
        bruto={bruto}
        tipoAtual={descontoTipo}
        valorAtual={descontoValor}
        aoAplicar={(t, v) => {
          setDescontoTipo(t);
          setDescontoValor(v);
          if (v !== "") toast.sucesso("Desconto aplicado.");
        }}
      />
      <SuspensasModal
        aberto={modalSuspensas}
        aoFechar={() => setModalSuspensas(false)}
        suspensas={suspensas}
        produtos={db.produtos}
        clientes={db.clientes}
        aoRecuperar={recuperar}
        aoRemover={(id) => {
          store.removerSuspensa(id);
          toast.info("Venda suspensa descartada.");
        }}
      />
      <ConfirmarAcao
        aberto={confirmarLimpar}
        aoFechar={() => setConfirmarLimpar(false)}
        aoConfirmar={() => {
          setCarrinho([]);
          setConfUnico(null);
          setLinhasMistas((ls) => ls.map((l) => ({ ...l, conf: undefined })));
        }}
        titulo="Limpar o carrinho?"
        mensagem="Todos os produtos serão removidos do carrinho."
        textoConfirmar="Limpar carrinho"
      />
      <ConfirmarAcao
        aberto={confirmarCancelar}
        aoFechar={() => setConfirmarCancelar(false)}
        aoConfirmar={() => {
          resetVenda();
          toast.info("Venda cancelada.");
        }}
        titulo="Cancelar a venda?"
        mensagem="O carrinho, o cliente, o desconto e o pagamento atuais serão descartados."
        textoConfirmar="Cancelar venda"
      />
      <ConfirmarAcao
        aberto={recuperarPendente !== null}
        aoFechar={() => setRecuperarPendente(null)}
        aoConfirmar={() => recuperarPendente && executarRecuperar(recuperarPendente)}
        titulo="Substituir o carrinho atual?"
        mensagem="O carrinho atual será substituído pela venda recuperada. Se quiser guardá-lo, suspenda-o primeiro."
        textoConfirmar="Substituir"
        perigo={false}
      />
      <ResumoVendaModal
        doc={resumo}
        clienteNome={resumo ? nomeCliente(db, resumo.clienteId) : ""}
        aoFechar={() => {
          setResumo(null);
          setTimeout(() => refPesq.current?.focus(), 50);
        }}
      />
    </div>
  );
}
