"use client";

// Design system do KwanzaMarket POS: componentes reutilizáveis, todos com texto em português.

import {
  forwardRef,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { ChevronLeft, ChevronRight, Inbox, Loader2, Search, X } from "lucide-react";
import { cn } from "@/lib/cn";

/* ------------------------------ Botão ------------------------------ */
type Variante = "primario" | "secundario" | "perigo" | "fantasma" | "aviso";
type Tamanho = "sm" | "md" | "lg";

const varianteCls: Record<Variante, string> = {
  primario: "bg-brand-700 text-white hover:bg-brand-800 shadow-sm disabled:bg-brand-300",
  secundario: "bg-white text-slate-800 border border-slate-300 hover:bg-slate-50 disabled:text-slate-400",
  perigo: "bg-red-600 text-white hover:bg-red-700 shadow-sm disabled:bg-red-300",
  aviso: "bg-amber-500 text-white hover:bg-amber-600 shadow-sm disabled:bg-amber-300",
  fantasma: "text-slate-700 hover:bg-slate-100 disabled:text-slate-400",
};
const tamanhoCls: Record<Tamanho, string> = {
  sm: "h-8 px-3 text-xs gap-1.5",
  md: "h-10 px-4 text-sm gap-2",
  lg: "h-12 px-5 text-base gap-2",
};

interface BotaoProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante;
  tamanho?: Tamanho;
  aCarregar?: boolean;
}

export const Botao = forwardRef<HTMLButtonElement, BotaoProps>(function Botao(
  { variante = "primario", tamanho = "md", aCarregar, className, children, disabled, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || aCarregar}
      className={cn(
        "inline-flex items-center justify-center rounded-lg font-medium transition-colors disabled:cursor-not-allowed",
        varianteCls[variante],
        tamanhoCls[tamanho],
        className,
      )}
      {...rest}
    >
      {aCarregar && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});

/* ------------------------------ Cartão ------------------------------ */
export function Cartao({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cn("rounded-xl2 border border-slate-200 bg-white shadow-card", className)}>{children}</section>;
}

export function CartaoCabecalho({ titulo, descricao, acao }: { titulo: string; descricao?: string; acao?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
      <div>
        <h2 className="text-sm font-semibold text-slate-900">{titulo}</h2>
        {descricao && <p className="text-xs text-slate-500">{descricao}</p>}
      </div>
      {acao}
    </header>
  );
}

/* ------------------------------ Distintivo ------------------------------ */
type Tom = "verde" | "vermelho" | "amarelo" | "cinza" | "azul";
const tomCls: Record<Tom, string> = {
  verde: "bg-green-50 text-green-800 ring-green-600/20",
  vermelho: "bg-red-50 text-red-800 ring-red-600/20",
  amarelo: "bg-amber-50 text-amber-900 ring-amber-600/25",
  cinza: "bg-slate-100 text-slate-700 ring-slate-500/20",
  azul: "bg-sky-50 text-sky-800 ring-sky-600/20",
};
export function Distintivo({ tom = "cinza", children, className }: { tom?: Tom; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", tomCls[tom], className)}>
      {children}
    </span>
  );
}

/* ------------------------------ Campos ------------------------------ */
const campoCls =
  "w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200 disabled:bg-slate-100 disabled:text-slate-500";

export function Campo({
  rotulo,
  erro,
  ajuda,
  obrigatorio,
  children,
  className,
}: {
  rotulo: string;
  erro?: string;
  ajuda?: string;
  obrigatorio?: boolean;
  children: (p: { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined }) => ReactNode;
  className?: string;
}) {
  const id = useId();
  const descId = erro || ajuda ? `${id}-desc` : undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-slate-700">
        {rotulo}
        {obrigatorio && <span className="text-red-600"> *</span>}
      </label>
      {children({ id, "aria-invalid": !!erro, "aria-describedby": descId })}
      {(erro || ajuda) && (
        <p id={descId} className={cn("mt-1 text-xs", erro ? "text-red-600" : "text-slate-500")}>
          {erro ?? ajuda}
        </p>
      )}
    </div>
  );
}

export const Entrada = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Entrada(
  { className, ...rest },
  ref,
) {
  return <input ref={ref} className={cn(campoCls, "h-10", rest["aria-invalid"] && "border-red-400", className)} {...rest} />;
});

export const Seleccao = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Seleccao(
  { className, children, ...rest },
  ref,
) {
  return (
    <select ref={ref} className={cn(campoCls, "h-10 pr-8", className)} {...rest}>
      {children}
    </select>
  );
});

export const AreaTexto = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function AreaTexto(
  { className, ...rest },
  ref,
) {
  return <textarea ref={ref} className={cn(campoCls, "min-h-[84px] py-2", className)} {...rest} />;
});

export function CampoPesquisa({
  valor,
  aoMudar,
  placeholder = "Pesquisar…",
  className,
  inputRef,
  rotulo = "Pesquisar",
}: {
  valor: string;
  aoMudar: (v: string) => void;
  placeholder?: string;
  className?: string;
  inputRef?: React.Ref<HTMLInputElement>;
  rotulo?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
      <input
        ref={inputRef}
        type="search"
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
        placeholder={placeholder}
        aria-label={rotulo}
        className={cn(campoCls, "h-10 pl-9")}
      />
    </div>
  );
}

/* ------------------------------ Janela modal ------------------------------ */
export function Modal({
  aberto,
  aoFechar,
  titulo,
  descricao,
  children,
  rodape,
  largura = "md",
  fecharFora = true,
}: {
  aberto: boolean;
  aoFechar: () => void;
  titulo: string;
  descricao?: string;
  children: ReactNode;
  rodape?: ReactNode;
  largura?: "sm" | "md" | "lg" | "xl";
  fecharFora?: boolean;
}) {
  const painel = useRef<HTMLDivElement>(null);
  const tituloId = useId();

  useEffect(() => {
    if (!aberto) return;
    const anterior = document.activeElement as HTMLElement | null;
    const aoTecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        aoFechar();
      }
      if (e.key === "Tab" && painel.current) {
        const focaveis = painel.current.querySelectorAll<HTMLElement>(
          'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])',
        );
        if (focaveis.length === 0) return;
        const primeiro = focaveis[0];
        const ultimo = focaveis[focaveis.length - 1];
        if (e.shiftKey && document.activeElement === primeiro) {
          e.preventDefault();
          ultimo.focus();
        } else if (!e.shiftKey && document.activeElement === ultimo) {
          e.preventDefault();
          primeiro.focus();
        }
      }
    };
    document.addEventListener("keydown", aoTecla);
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => {
      const alvo = painel.current?.querySelector<HTMLElement>("[data-autofocus],input:not([disabled]),select:not([disabled]),textarea:not([disabled])");
      (alvo ?? painel.current)?.focus();
    }, 30);
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", aoTecla);
      document.body.style.overflow = "";
      anterior?.focus?.();
    };
  }, [aberto, aoFechar]);

  if (!aberto) return null;
  const larg = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl" }[largura];
  return (
    <div className="nao-imprimir fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-slate-900/50" onClick={fecharFora ? aoFechar : undefined} aria-hidden />
      <div
        ref={painel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        tabIndex={-1}
        className={cn("relative flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-pop focus:outline-none sm:rounded-2xl", larg)}
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 id={tituloId} className="text-base font-semibold text-slate-900">
              {titulo}
            </h2>
            {descricao && <p className="mt-0.5 text-sm text-slate-500">{descricao}</p>}
          </div>
          <button onClick={aoFechar} aria-label="Fechar janela" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {rodape && <footer className="flex flex-wrap justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3 sm:rounded-b-2xl">{rodape}</footer>}
      </div>
    </div>
  );
}

export function ConfirmarAcao({
  aberto,
  aoFechar,
  aoConfirmar,
  titulo,
  mensagem,
  textoConfirmar = "Confirmar",
  perigo = true,
}: {
  aberto: boolean;
  aoFechar: () => void;
  aoConfirmar: () => void;
  titulo: string;
  mensagem: string;
  textoConfirmar?: string;
  perigo?: boolean;
}) {
  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo={titulo}
      largura="sm"
      rodape={
        <>
          <Botao variante="secundario" onClick={aoFechar}>
            Voltar
          </Botao>
          <Botao
            variante={perigo ? "perigo" : "primario"}
            onClick={() => {
              aoConfirmar();
              aoFechar();
            }}
          >
            {textoConfirmar}
          </Botao>
        </>
      }
    >
      <p className="text-sm text-slate-700">{mensagem}</p>
    </Modal>
  );
}

/* ------------------------------ Estados ------------------------------ */
export function EstadoVazio({ titulo, descricao, acao, icone }: { titulo: string; descricao?: string; acao?: ReactNode; icone?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <div className="rounded-full bg-slate-100 p-3 text-slate-500">{icone ?? <Inbox className="h-6 w-6" aria-hidden />}</div>
      <p className="text-sm font-semibold text-slate-800">{titulo}</p>
      {descricao && <p className="max-w-sm text-sm text-slate-500">{descricao}</p>}
      {acao && <div className="mt-2">{acao}</div>}
    </div>
  );
}

export function Aviso({ tom = "azul", titulo, children }: { tom?: Tom; titulo?: string; children: ReactNode }) {
  const cls: Record<Tom, string> = {
    azul: "border-sky-200 bg-sky-50 text-sky-900",
    amarelo: "border-amber-200 bg-amber-50 text-amber-900",
    vermelho: "border-red-200 bg-red-50 text-red-900",
    verde: "border-green-200 bg-green-50 text-green-900",
    cinza: "border-slate-200 bg-slate-50 text-slate-800",
  };
  return (
    <div role="note" className={cn("rounded-lg border px-4 py-3 text-sm", cls[tom])}>
      {titulo && <p className="mb-0.5 font-semibold">{titulo}</p>}
      <div>{children}</div>
    </div>
  );
}

/* ------------------------------ Cabeçalho de página e indicadores ------------------------------ */
export function CabecalhoPagina({ titulo, descricao, acoes }: { titulo: string; descricao?: string; acoes?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{titulo}</h1>
        {descricao && <p className="mt-0.5 text-sm text-slate-500">{descricao}</p>}
      </div>
      {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
    </div>
  );
}

export function Indicador({
  rotulo,
  valor,
  detalhe,
  icone,
  tom = "verde",
}: {
  rotulo: string;
  valor: string;
  detalhe?: string;
  icone: ReactNode;
  tom?: "verde" | "vermelho" | "amarelo" | "azul" | "cinza";
}) {
  const fundo = {
    verde: "bg-brand-50 text-brand-700",
    vermelho: "bg-red-50 text-red-700",
    amarelo: "bg-amber-50 text-amber-700",
    azul: "bg-sky-50 text-sky-700",
    cinza: "bg-slate-100 text-slate-600",
  }[tom];
  return (
    <Cartao className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">{rotulo}</p>
          <p className="mt-1 truncate text-xl font-bold tabular-nums text-slate-900 sm:text-2xl">{valor}</p>
          {detalhe && <p className="mt-0.5 text-xs text-slate-500">{detalhe}</p>}
        </div>
        <div className={cn("rounded-lg p-2.5", fundo)} aria-hidden>
          {icone}
        </div>
      </div>
    </Cartao>
  );
}

/* ------------------------------ Tabelas ------------------------------ */
export function Tabela({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="tabela w-full text-left text-sm">{children}</table>
    </div>
  );
}
export function TCabecalho({ children }: { children: ReactNode }) {
  return <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">{children}</thead>;
}
export function TH({ children, className, direita }: { children?: ReactNode; className?: string; direita?: boolean }) {
  return (
    <th scope="col" className={cn("whitespace-nowrap px-4 py-2.5 font-semibold", direita && "text-right", className)}>
      {children}
    </th>
  );
}
export function TCorpo({ children }: { children: ReactNode }) {
  return <tbody className="divide-y divide-slate-100">{children}</tbody>;
}
export function TR({ children, aoClicar, className }: { children: ReactNode; aoClicar?: () => void; className?: string }) {
  return (
    <tr
      onClick={aoClicar}
      onKeyDown={aoClicar ? (e) => (e.key === "Enter" ? aoClicar() : undefined) : undefined}
      tabIndex={aoClicar ? 0 : undefined}
      className={cn("hover:bg-slate-50/70", aoClicar && "cursor-pointer", className)}
    >
      {children}
    </tr>
  );
}
export function TD({ children, className, direita, colSpan }: { children?: ReactNode; className?: string; direita?: boolean; colSpan?: number }) {
  return (
    <td colSpan={colSpan} className={cn("px-4 py-3 text-slate-800", direita && "text-right tabular-nums", className)}>
      {children}
    </td>
  );
}

/* ------------------------------ Paginação ------------------------------ */
export function usePaginacao<T>(itens: T[], porPagina = 10) {
  const [pagina, setPagina] = useState(1);
  const total = Math.max(1, Math.ceil(itens.length / porPagina));
  useEffect(() => {
    if (pagina > total) setPagina(total);
  }, [pagina, total]);
  const visiveis = useMemo(() => itens.slice((pagina - 1) * porPagina, pagina * porPagina), [itens, pagina, porPagina]);
  return { pagina, setPagina, total, visiveis, porPagina, quantidade: itens.length };
}

export function Paginacao({ pagina, total, setPagina, quantidade, porPagina }: { pagina: number; total: number; setPagina: (n: number) => void; quantidade: number; porPagina: number }) {
  if (quantidade <= porPagina) return null;
  const de = (pagina - 1) * porPagina + 1;
  const ate = Math.min(quantidade, pagina * porPagina);
  return (
    <nav aria-label="Paginação" className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-600">
      <span>
        {de}–{ate} de {quantidade}
      </span>
      <div className="flex items-center gap-1">
        <Botao tamanho="sm" variante="secundario" onClick={() => setPagina(pagina - 1)} disabled={pagina <= 1} aria-label="Página anterior">
          <ChevronLeft className="h-4 w-4" />
        </Botao>
        <span className="px-2 tabular-nums">
          {pagina} / {total}
        </span>
        <Botao tamanho="sm" variante="secundario" onClick={() => setPagina(pagina + 1)} disabled={pagina >= total} aria-label="Página seguinte">
          <ChevronRight className="h-4 w-4" />
        </Botao>
      </div>
    </nav>
  );
}

/* ------------------------------ Separadores ------------------------------ */
export function Separadores<T extends string>({ itens, ativo, aoMudar }: { itens: { id: T; nome: string }[]; ativo: T; aoMudar: (id: T) => void }) {
  return (
    <div role="tablist" className="flex gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1">
      {itens.map((i) => (
        <button
          key={i.id}
          role="tab"
          aria-selected={ativo === i.id}
          onClick={() => aoMudar(i.id)}
          className={cn(
            "whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
            ativo === i.id ? "bg-white text-brand-800 shadow-sm" : "text-slate-600 hover:text-slate-900",
          )}
        >
          {i.nome}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------ Interruptor ------------------------------ */
export function Interruptor({ ligado, aoMudar, rotulo }: { ligado: boolean; aoMudar: (v: boolean) => void; rotulo: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      aria-label={rotulo}
      onClick={() => aoMudar(!ligado)}
      className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors", ligado ? "bg-brand-600" : "bg-slate-300")}
    >
      <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all", ligado ? "left-[22px]" : "left-0.5")} />
    </button>
  );
}
