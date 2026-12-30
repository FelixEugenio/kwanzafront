"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Pause, Play, Printer, FileText, Trash2 } from "lucide-react";
import { Aviso, Botao, CampoPesquisa, ConfirmarAcao, Distintivo, Entrada, EstadoVazio, Modal } from "@/components/ui";
import { abrirImpressao } from "@/components/documentos/DocumentoImpressao";
import { cn } from "@/lib/cn";
import { lerNumero } from "@/lib/csv";
import { arredondar, dataHora, kz, normalizar } from "@/lib/format";
import { metodoDocumento, NOMES_TIPO_DOCUMENTO } from "@/lib/calc";
import type { Cliente, Documento, Produto, VendaSuspensa } from "@/lib/types";

export type TipoDesconto = "kz" | "pct";

/* ------------------------- Desconto (com PIN do gerente) ------------------------- */
export function DescontoModal({
  aberto,
  aoFechar,
  podeDireto,
  autorizado,
  pin,
  pinNoServidor = false,
  aoAutorizar,
  bruto,
  tipoAtual,
  valorAtual,
  aoAplicar,
}: {
  aberto: boolean;
  aoFechar: () => void;
  podeDireto: boolean;
  autorizado: boolean;
  pin: string;
  /** Modo API: o PIN é validado pelo servidor ao finalizar a venda. */
  pinNoServidor?: boolean;
  aoAutorizar: (pin: string) => void;
  bruto: number;
  tipoAtual: TipoDesconto;
  valorAtual: string;
  aoAplicar: (tipo: TipoDesconto, valor: string) => void;
}) {
  const [pinTxt, setPinTxt] = useState("");
  const [erroPin, setErroPin] = useState("");
  const [tipo, setTipo] = useState<TipoDesconto>(tipoAtual);
  const [valor, setValor] = useState(valorAtual);

  useEffect(() => {
    if (aberto) {
      setPinTxt("");
      setErroPin("");
      setTipo(tipoAtual);
      setValor(valorAtual);
    }
  }, [aberto, tipoAtual, valorAtual]);

  const liberado = podeDireto || autorizado;
  const v = lerNumero(valor);
  const valido = Number.isFinite(v) && v > 0 && (tipo === "kz" ? v <= bruto : v <= 100);
  const descontoKz = valido ? arredondar(tipo === "kz" ? v : (bruto * v) / 100) : 0;

  const validarPin = () => {
    if (pinNoServidor ? /^\d{4,8}$/.test(pinTxt) : pinTxt === pin) {
      setErroPin("");
      aoAutorizar(pinTxt);
    } else {
      setErroPin("PIN incorreto. Tente novamente.");
    }
  };

  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo="Desconto da venda"
      largura="sm"
      rodape={
        liberado ? (
          <>
            {valorAtual !== "" && (
              <Botao
                variante="secundario"
                onClick={() => {
                  aoAplicar("kz", "");
                  aoFechar();
                }}
              >
                Remover desconto
              </Botao>
            )}
            <Botao variante="secundario" onClick={aoFechar}>
              Cancelar
            </Botao>
            <Botao
              disabled={!valido}
              onClick={() => {
                aoAplicar(tipo, valor);
                aoFechar();
              }}
            >
              Aplicar desconto
            </Botao>
          </>
        ) : (
          <>
            <Botao variante="secundario" onClick={aoFechar}>
              Cancelar
            </Botao>
            <Botao onClick={validarPin} disabled={pinTxt.length === 0}>
              Validar PIN
            </Botao>
          </>
        )
      }
    >
      {liberado ? (
        <div className="space-y-3">
          <div role="group" aria-label="Tipo de desconto" className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                { id: "kz", nome: "Valor (Kz)" },
                { id: "pct", nome: "Percentagem (%)" },
              ] as { id: TipoDesconto; nome: string }[]
            ).map((o) => (
              <button
                key={o.id}
                onClick={() => setTipo(o.id)}
                aria-pressed={tipo === o.id}
                className={cn("rounded-md px-3 py-1.5 text-sm font-medium", tipo === o.id ? "bg-white text-brand-800 shadow-sm" : "text-slate-600")}
              >
                {o.nome}
              </button>
            ))}
          </div>
          <Entrada
            data-autofocus
            inputMode="decimal"
            aria-label={tipo === "kz" ? "Desconto em Kz" : "Desconto em percentagem"}
            placeholder={tipo === "kz" ? "Ex.: 500" : "Ex.: 5"}
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && valido) {
                aoAplicar(tipo, valor);
                aoFechar();
              }
            }}
          />
          <p className="text-sm text-slate-600">
            Subtotal: <strong>{kz(bruto)}</strong>
            {valido && (
              <>
                {" "}
                · Desconto: <strong>{kz(descontoKz)}</strong> · Novo total: <strong>{kz(arredondar(bruto - descontoKz))}</strong>
              </>
            )}
          </p>
          {valor !== "" && !valido && (
            <p className="text-sm text-red-600">{tipo === "kz" ? "O desconto não pode ser superior ao subtotal." : "Indique uma percentagem entre 0 e 100."}</p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <Aviso tom="amarelo" titulo="Autorização necessária">
            <span className="flex items-start gap-2">
              <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              O seu perfil não pode aplicar descontos. Peça ao gerente para introduzir o PIN de autorização.
            </span>
          </Aviso>
          <Entrada
            data-autofocus
            type="password"
            inputMode="numeric"
            aria-label="PIN do gerente"
            placeholder="PIN do gerente"
            value={pinTxt}
            onChange={(e) => setPinTxt(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && validarPin()}
            aria-invalid={!!erroPin}
          />
          {erroPin && <p className="text-sm text-red-600">{erroPin}</p>}
        </div>
      )}
    </Modal>
  );
}

/* ------------------------- Escolha de cliente ------------------------- */
export function ClienteModal({
  aberto,
  aoFechar,
  clientes,
  selecionado,
  aoEscolher,
}: {
  aberto: boolean;
  aoFechar: () => void;
  clientes: Cliente[];
  selecionado: string | null;
  aoEscolher: (id: string | null) => void;
}) {
  const [busca, setBusca] = useState("");
  useEffect(() => {
    if (aberto) setBusca("");
  }, [aberto]);
  const lista = useMemo(() => {
    const t = normalizar(busca.trim());
    return clientes.filter((c) => !t || normalizar(c.nome).includes(t) || c.nif.toLowerCase().includes(t));
  }, [clientes, busca]);

  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo="Selecionar cliente" descricao="Pesquise por nome ou NIF." largura="md">
      <div className="space-y-3">
        <CampoPesquisa valor={busca} aoMudar={setBusca} placeholder="Nome ou NIF do cliente…" rotulo="Pesquisar cliente" />
        <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
          <li>
            <button
              onClick={() => {
                aoEscolher(null);
                aoFechar();
              }}
              className={cn("flex w-full items-center justify-between px-4 py-3 text-left hover:bg-slate-50", selecionado === null && "bg-brand-50")}
            >
              <span>
                <span className="block text-sm font-semibold">Cliente ocasional</span>
                <span className="block text-xs text-slate-500">Venda sem identificar o cliente</span>
              </span>
              {selecionado === null && <Distintivo tom="verde">Selecionado</Distintivo>}
            </button>
          </li>
          {lista.map((c) => (
            <li key={c.id}>
              <button
                onClick={() => {
                  aoEscolher(c.id);
                  aoFechar();
                }}
                className={cn("flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50", selecionado === c.id && "bg-brand-50")}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{c.nome}</span>
                  <span className="block text-xs text-slate-500">{c.nif ? `NIF ${c.nif}` : "Sem NIF"}</span>
                </span>
                {selecionado === c.id && <Distintivo tom="verde">Selecionado</Distintivo>}
              </button>
            </li>
          ))}
          {lista.length === 0 && (
            <li>
              <EstadoVazio titulo="Nenhum cliente encontrado" descricao="Registe novos clientes no módulo Clientes ou venda a cliente ocasional." />
            </li>
          )}
        </ul>
      </div>
    </Modal>
  );
}

/* ------------------------- Vendas suspensas ------------------------- */
export function SuspensasModal({
  aberto,
  aoFechar,
  suspensas,
  produtos,
  clientes,
  aoRecuperar,
  aoRemover,
}: {
  aberto: boolean;
  aoFechar: () => void;
  suspensas: VendaSuspensa[];
  produtos: Produto[];
  clientes: Cliente[];
  aoRecuperar: (id: string) => void;
  aoRemover: (id: string) => void;
}) {
  const [remover, setRemover] = useState<string | null>(null);
  const totalDe = (v: VendaSuspensa) =>
    arredondar(v.itens.reduce((s, i) => s + (produtos.find((p) => p.id === i.produtoId)?.preco ?? 0) * i.qtd, 0) - v.desconto);

  return (
    <>
      <Modal aberto={aberto} aoFechar={aoFechar} titulo="Vendas suspensas" descricao="Recupere uma venda guardada para continuar de onde ficou." largura="md">
        {suspensas.length === 0 ? (
          <EstadoVazio
            icone={<Pause className="h-6 w-6" aria-hidden />}
            titulo="Sem vendas suspensas"
            descricao="Use o botão «Suspender venda» para guardar o carrinho atual e atender outro cliente."
          />
        ) : (
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {suspensas.map((v) => {
              const cli = v.clienteId ? clientes.find((c) => c.id === v.clienteId)?.nome ?? "Cliente removido" : "Cliente ocasional";
              const nItens = v.itens.reduce((s, i) => s + i.qtd, 0);
              return (
                <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{cli}</p>
                    <p className="text-xs text-slate-500">
                      {dataHora(v.data)} · {nItens} un · {kz(totalDe(v))}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Botao tamanho="sm" onClick={() => aoRecuperar(v.id)}>
                      <Play className="h-3.5 w-3.5" /> Recuperar
                    </Botao>
                    <Botao tamanho="sm" variante="secundario" aria-label={`Descartar venda suspensa de ${cli}`} onClick={() => setRemover(v.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Botao>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Modal>
      <ConfirmarAcao
        aberto={remover !== null}
        aoFechar={() => setRemover(null)}
        aoConfirmar={() => remover && aoRemover(remover)}
        titulo="Descartar venda suspensa?"
        mensagem="Os produtos desta venda suspensa serão descartados. Esta ação não pode ser desfeita."
        textoConfirmar="Descartar"
      />
    </>
  );
}

/* ------------------------- Resumo após a venda ------------------------- */
export function ResumoVendaModal({ doc, clienteNome, aoFechar }: { doc: Documento | null; clienteNome: string; aoFechar: () => void }) {
  const router = useRouter();
  if (!doc) return null;
  const aPrazo = doc.tipo === "fatura";
  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={aPrazo ? "Fatura emitida" : "Venda concluída"}
      descricao={`${NOMES_TIPO_DOCUMENTO[doc.tipo]} ${doc.numero}`}
      largura="md"
      rodape={
        <>
          <Botao variante="secundario" onClick={() => abrirImpressao(doc.id, "termico")}>
            <Printer className="h-4 w-4" /> Imprimir recibo
          </Botao>
          <Botao variante="secundario" onClick={() => abrirImpressao(doc.id, "a4")}>
            <Printer className="h-4 w-4" /> Imprimir A4
          </Botao>
          <Botao
            variante="secundario"
            onClick={() => {
              aoFechar();
              router.push(`/faturacao?q=${encodeURIComponent(doc.numero)}`);
            }}
          >
            <FileText className="h-4 w-4" /> Ver documento
          </Botao>
          <Botao data-autofocus onClick={aoFechar}>
            Nova venda
          </Botao>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-xl bg-brand-50 p-4 text-center">
          <p className="text-xs font-medium uppercase tracking-wide text-brand-700">Total</p>
          <p className="text-3xl font-bold tabular-nums text-brand-900">{kz(doc.total)}</p>
          {aPrazo ? (
            <p className="mt-1 text-sm text-amber-800">Pendente de pagamento (venda a prazo)</p>
          ) : (
            <p className="mt-1 text-sm text-brand-800">
              {metodoDocumento(doc.pagamentos)}
              {doc.troco > 0 && ` · Troco: ${kz(doc.troco)}`}
            </p>
          )}
        </div>
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <div>
            <dt className="text-xs text-slate-500">Cliente</dt>
            <dd className="font-medium">{clienteNome}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Data e hora</dt>
            <dd className="font-medium">{dataHora(doc.data)}</dd>
          </div>
        </dl>
        <ul className="max-h-44 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 text-sm">
          {doc.linhas.map((l, i) => (
            <li key={`${l.produtoId}-${i}`} className="flex justify-between gap-3 px-3 py-2">
              <span className="min-w-0 truncate">
                {l.qtd} × {l.nome}
              </span>
              <span className="tabular-nums">{kz(l.preco * l.qtd - l.desconto)}</span>
            </li>
          ))}
        </ul>
        {doc.pagamentos.some((p) => p.referencia) && (
          <Aviso tom="cinza" titulo="Multicaixa Express">
            {doc.pagamentos
              .filter((p) => p.referencia)
              .map((p, i) => (
                <span key={i} className="block">
                  Entidade {p.entidade} · Referência {p.referencia}
                  {p.origemGateway === "simulado" ? " (simulação, sem valor real)" : ""}
                </span>
              ))}
          </Aviso>
        )}
        <p className="text-center text-xs text-slate-500">Documento sem validade fiscal.</p>
      </div>
    </Modal>
  );
}
