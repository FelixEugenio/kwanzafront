"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, Bell, ChevronDown, Lock, Menu, PackageX, ShieldCheck, ShoppingCart, Wallet, X } from "lucide-react";
import { useStore } from "@/store/StoreProvider";
import { useAuth } from "@/store/AuthProvider";
import { modoApi } from "@/services/api/config";
import { MENU, IconeMarca } from "./navegacao";
import { Botao, CampoPesquisa, Distintivo, EstadoVazio } from "@/components/ui";
import { cn } from "@/lib/cn";
import { iniciais, normalizar } from "@/lib/format";
import { estadoStock, sessaoAberta } from "@/lib/selectors";
import { nomePapel } from "@/lib/permissions";
import { useToast } from "@/components/ui/Toast";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { db, pode, utilizador } = useStore();
  const [menuAberto, setMenuAberto] = useState(false);

  useEffect(() => setMenuAberto(false), [pathname]);

  const itemAtual = MENU.find((m) => (m.href === "/" ? pathname === "/" : pathname.startsWith(m.href)));
  const bloqueado = !!itemAtual?.permissao && !pode(itemAtual.permissao);

  return (
    <div className="min-h-screen">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-[200] focus:rounded focus:bg-white focus:px-3 focus:py-2">
        Saltar para o conteúdo
      </a>
      {/* Sidebar fixa (computador) */}
      <aside className="nao-imprimir fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-brand-900 text-white lg:flex">
        <Sidebar />
      </aside>

      {/* Sidebar em gaveta (telemóvel e tablet) */}
      {menuAberto && (
        <div className="nao-imprimir fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setMenuAberto(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-brand-900 text-white shadow-pop">
            <button onClick={() => setMenuAberto(false)} aria-label="Fechar menu" className="absolute right-3 top-3 rounded-lg p-2 text-white/80 hover:bg-white/10">
              <X className="h-5 w-5" />
            </button>
            <Sidebar />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <Topbar aoAbrirMenu={() => setMenuAberto(true)} />
        <main id="conteudo" className="mx-auto max-w-[1500px] px-4 py-5 sm:px-6 lg:px-8">
          <p className="nao-imprimir mb-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>
              Os dados vêm do servidor. Os relatórios (marcados «local») são calculados no navegador a partir dos dados carregados. Os documentos{" "}
              <strong>não são documentos fiscais certificados</strong>.
            </span>
          </p>
          {bloqueado ? (
            <EstadoVazio
              icone={<Lock className="h-6 w-6" />}
              titulo="Sem permissão para aceder a esta página"
              descricao={`O perfil «${nomePapel(utilizador.papel)}» não tem acesso a este módulo. Mude de perfil no canto superior direito para testar.`}
            />
          ) : (
            children
          )}
        </main>
      </div>
      <span className="sr-only">{db.config.nomeComercial}</span>
    </div>
  );
}

function Sidebar() {
  const pathname = usePathname();
  const { db, pode } = useStore();
  const itens = MENU.filter((m) => !m.permissao || pode(m.permissao));
  return (
    <>
      <div className="flex items-center gap-3 px-5 py-5">
        {db.config.logotipo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={db.config.logotipo} alt="" className="h-10 w-10 rounded-lg bg-white object-contain p-1" />
        ) : (
          <div className="rounded-lg bg-brand-500 p-2">
            <IconeMarca className="h-6 w-6 text-white" aria-hidden />
          </div>
        )}
        <div className="min-w-0">
          <p className="text-base font-bold leading-tight">KwanzaMarket POS</p>
          <p className="truncate text-xs text-white/60">{db.config.nomeComercial}</p>
        </div>
      </div>
      <nav aria-label="Módulos" className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
        {itens.map((m) => {
          const ativo = m.href === "/" ? pathname === "/" : pathname.startsWith(m.href);
          const Icone = m.icone;
          return (
            <Link
              key={m.href}
              href={m.href}
              aria-current={ativo ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                ativo ? "bg-white/15 text-white" : "text-white/75 hover:bg-white/10 hover:text-white",
              )}
            >
              <Icone className="h-[18px] w-[18px] shrink-0" aria-hidden />
              <span className="truncate">{m.nome}</span>
              {m.local && <span className="ml-auto rounded bg-white/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-white/60">local</span>}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/10 px-5 py-3 text-xs text-white/50">Angola · Kz (AOA) · DD/MM/AAAA</div>
    </>
  );
}

function useFechar(aberto: boolean, fechar: () => void, ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!aberto) return;
    const aoClicar = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) fechar();
    };
    const aoTecla = (e: KeyboardEvent) => e.key === "Escape" && fechar();
    document.addEventListener("mousedown", aoClicar);
    document.addEventListener("keydown", aoTecla);
    return () => {
      document.removeEventListener("mousedown", aoClicar);
      document.removeEventListener("keydown", aoTecla);
    };
  }, [aberto, fechar, ref]);
}

function Topbar({ aoAbrirMenu }: { aoAbrirMenu: () => void }) {
  const { db, utilizador } = useStore();
  const auth = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [termo, setTermo] = useState("");
  const [pesqAberta, setPesqAberta] = useState(false);
  const [notifAberta, setNotifAberta] = useState(false);
  const [perfilAberto, setPerfilAberto] = useState(false);
  const refPesq = useRef<HTMLDivElement>(null);
  const refNotif = useRef<HTMLDivElement>(null);
  const refPerfil = useRef<HTMLDivElement>(null);
  useFechar(pesqAberta, () => setPesqAberta(false), refPesq);
  useFechar(notifAberta, () => setNotifAberta(false), refNotif);
  useFechar(perfilAberto, () => setPerfilAberto(false), refPerfil);

  const resultados = useMemo(() => {
    const t = normalizar(termo.trim());
    if (t.length < 2) return null;
    return {
      produtos: db.produtos.filter((p) => normalizar(p.nome).includes(t) || p.codigo.toLowerCase().includes(t) || p.barras.includes(t)).slice(0, 4),
      clientes: db.clientes.filter((c) => normalizar(c.nome).includes(t) || c.nif.includes(t)).slice(0, 3),
      documentos: db.documentos.filter((d) => normalizar(d.numero).includes(t)).slice(0, 3),
    };
  }, [termo, db.produtos, db.clientes, db.documentos]);

  const alertas = useMemo(() => {
    const esgotados = db.produtos.filter((p) => p.ativo && estadoStock(p) === "esgotado");
    const baixos = db.produtos.filter((p) => p.ativo && estadoStock(p) === "baixo");
    const pendentes = db.documentos.filter((d) => d.tipo === "fatura" && d.estado === "Pendente");
    const caixaFechada = !sessaoAberta(db);
    return { esgotados, baixos, pendentes, caixaFechada, total: esgotados.length + baixos.length + pendentes.length + (caixaFechada ? 1 : 0) };
  }, [db]);

  const ir = (href: string) => {
    setPesqAberta(false);
    setNotifAberta(false);
    setTermo("");
    router.push(href);
  };

  const vazio = resultados && resultados.produtos.length + resultados.clientes.length + resultados.documentos.length === 0;

  return (
    <header className="nao-imprimir sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
      <button onClick={aoAbrirMenu} aria-label="Abrir menu" className="rounded-lg p-2 text-slate-700 hover:bg-slate-100 lg:hidden">
        <Menu className="h-5 w-5" />
      </button>

      <div ref={refPesq} className="relative min-w-0 flex-1 sm:max-w-md">
        <CampoPesquisa
          valor={termo}
          aoMudar={(v) => {
            setTermo(v);
            setPesqAberta(true);
          }}
          placeholder="Pesquisa global: produtos, clientes, documentos…"
          rotulo="Pesquisa global"
        />
        {pesqAberta && resultados && (
          <div className="absolute left-0 right-0 top-12 z-30 max-h-96 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-pop">
            {vazio && <p className="px-3 py-4 text-center text-sm text-slate-500">Nada encontrado para «{termo}».</p>}
            {resultados.produtos.length > 0 && (
              <GrupoResultados titulo="Produtos">
                {resultados.produtos.map((p) => (
                  <ItemResultado key={p.id} titulo={p.nome} sub={`${p.codigo} · stock ${p.stock}`} aoClicar={() => ir(`/produtos?q=${encodeURIComponent(p.codigo)}`)} />
                ))}
              </GrupoResultados>
            )}
            {resultados.clientes.length > 0 && (
              <GrupoResultados titulo="Clientes">
                {resultados.clientes.map((c) => (
                  <ItemResultado key={c.id} titulo={c.nome} sub={c.nif ? `NIF ${c.nif}` : "Sem NIF"} aoClicar={() => ir(`/clientes?q=${encodeURIComponent(c.nome)}`)} />
                ))}
              </GrupoResultados>
            )}
            {resultados.documentos.length > 0 && (
              <GrupoResultados titulo="Documentos">
                {resultados.documentos.map((d) => (
                  <ItemResultado key={d.id} titulo={d.numero} sub={d.estado} aoClicar={() => ir(`/faturacao?q=${encodeURIComponent(d.numero)}`)} />
                ))}
              </GrupoResultados>
            )}
          </div>
        )}
      </div>

      <nav aria-label="Atalhos" className="hidden items-center gap-1 xl:flex">
        <Botao variante="primario" tamanho="sm" onClick={() => router.push("/pos")}>
          <ShoppingCart className="h-4 w-4" /> Vender
        </Botao>
        <Botao variante="secundario" tamanho="sm" onClick={() => router.push("/produtos")}>
          Produtos
        </Botao>
        <Botao variante="secundario" tamanho="sm" onClick={() => router.push("/caixa")}>
          <Wallet className="h-4 w-4" /> Caixa
        </Botao>
      </nav>

      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        {/* Notificações */}
        <div ref={refNotif} className="relative">
          <button
            onClick={() => setNotifAberta((v) => !v)}
            aria-label={`Notificações${alertas.total ? `: ${alertas.total} alertas` : ""}`}
            aria-expanded={notifAberta}
            className="relative rounded-lg p-2 text-slate-700 hover:bg-slate-100"
          >
            <Bell className="h-5 w-5" />
            {alertas.total > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{alertas.total}</span>
            )}
          </button>
          {notifAberta && (
            <div className="absolute right-0 top-12 z-30 w-80 max-w-[90vw] rounded-xl border border-slate-200 bg-white p-2 shadow-pop">
              <p className="px-3 py-2 text-sm font-semibold text-slate-900">Notificações</p>
              {alertas.total === 0 && <p className="px-3 pb-3 text-sm text-slate-500">Sem alertas de momento.</p>}
              {alertas.caixaFechada && (
                <ItemResultado titulo="A caixa está fechada" sub="Abra a caixa para registar vendas." aoClicar={() => ir("/caixa")} icone={<Wallet className="h-4 w-4 text-amber-600" />} />
              )}
              {alertas.esgotados.length > 0 && (
                <ItemResultado
                  titulo={`${alertas.esgotados.length} produto(s) esgotado(s)`}
                  sub={alertas.esgotados.slice(0, 3).map((p) => p.nome).join(", ")}
                  aoClicar={() => ir("/stock")}
                  icone={<PackageX className="h-4 w-4 text-red-600" />}
                />
              )}
              {alertas.baixos.length > 0 && (
                <ItemResultado
                  titulo={`${alertas.baixos.length} produto(s) com stock baixo`}
                  sub={alertas.baixos.slice(0, 3).map((p) => p.nome).join(", ")}
                  aoClicar={() => ir("/stock")}
                  icone={<AlertTriangle className="h-4 w-4 text-amber-600" />}
                />
              )}
              {alertas.pendentes.length > 0 && (
                <ItemResultado
                  titulo={`${alertas.pendentes.length} fatura(s) por receber`}
                  sub="Faturas a prazo pendentes de pagamento."
                  aoClicar={() => ir("/faturacao")}
                  icone={<ShieldCheck className="h-4 w-4 text-sky-600" />}
                />
              )}
            </div>
          )}
        </div>

        {/* Perfil */}
        <div ref={refPerfil} className="relative">
          <button
            onClick={() => setPerfilAberto((v) => !v)}
            aria-expanded={perfilAberto}
            aria-label="Menu do utilizador"
            className="flex items-center gap-2 rounded-lg p-1.5 hover:bg-slate-100"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-700 text-xs font-bold text-white">{iniciais(utilizador.nome)}</span>
            <span className="hidden text-left sm:block">
              <span className="block text-sm font-semibold leading-tight text-slate-900">{utilizador.nome}</span>
              <span className="block text-xs text-slate-500">{nomePapel(utilizador.papel)}</span>
            </span>
            <ChevronDown className="hidden h-4 w-4 text-slate-500 sm:block" />
          </button>
          {perfilAberto && (
            <div className="absolute right-0 top-12 z-30 w-64 rounded-xl border border-slate-200 bg-white p-2 shadow-pop">
              <p className="px-3 pt-2 text-sm font-medium text-slate-900">{utilizador.nome}</p>
              <p className="px-3 pb-2 text-xs text-slate-500">{utilizador.email}</p>
              <button onClick={() => void auth.sair().then(() => router.replace("/login"))} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-700 hover:bg-red-50">
                <Lock className="h-4 w-4" /> Terminar sessão
              </button>
            </div>
          )}
        </div>
      </div>

    </header>
  );
}

function GrupoResultados({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="mb-1">
      <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{titulo}</p>
      {children}
    </div>
  );
}

function ItemResultado({ titulo, sub, aoClicar, icone }: { titulo: string; sub?: string; aoClicar: () => void; icone?: ReactNode }) {
  return (
    <button onClick={aoClicar} className="flex w-full items-start gap-3 rounded-lg px-3 py-2 text-left hover:bg-slate-50">
      {icone && <span className="mt-0.5">{icone}</span>}
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium text-slate-900">{titulo}</span>
        {sub && <span className="block truncate text-xs text-slate-500">{sub}</span>}
      </span>
    </button>
  );
}
