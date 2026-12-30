"use client";

import { useState, type FormEvent } from "react";
import { Pencil, Plus, Tags, Trash2 } from "lucide-react";
import { useStore } from "@/store/StoreProvider";
import { useToast } from "@/components/ui/Toast";
import { Aviso, Botao, CabecalhoPagina, Campo, Cartao, ConfirmarAcao, Entrada, EstadoVazio, Modal } from "@/components/ui";
import { BotaoIcone } from "@/components/produtos/BotaoIcone";
import { numero } from "@/lib/format";
import type { Categoria } from "@/lib/types";

const CORES = ["#2563eb", "#b45309", "#7c3aed", "#0891b2", "#db2777", "#0ea5e9", "#ea580c", "#16a34a", "#dc2626", "#475569"];

export default function CategoriasPage() {
  const { db, pode, guardarCategoria, removerCategoria } = useStore();
  const toast = useToast();
  const podeEditar = pode("produtos.editar");
  const [form, setForm] = useState<{ categoria?: Categoria } | null>(null);
  const [aRemover, setARemover] = useState<Categoria | null>(null);

  return (
    <>
      <CabecalhoPagina
        titulo="Categorias"
        descricao="Organize os produtos por categorias para facilitar a venda e os relatórios."
        acoes={
          <Botao onClick={() => setForm({})} disabled={!podeEditar} title={podeEditar ? undefined : "Sem permissão para editar produtos"}>
            <Plus className="h-4 w-4" /> Nova categoria
          </Botao>
        }
      />

      {db.categorias.length === 0 ? (
        <Cartao>
          <EstadoVazio
            icone={<Tags className="h-6 w-6" />}
            titulo="Ainda não existem categorias"
            descricao="Crie categorias como Bebidas, Mercearia ou Limpeza para organizar os produtos."
            acao={podeEditar ? <Botao onClick={() => setForm({})}>Criar primeira categoria</Botao> : undefined}
          />
        </Cartao>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {db.categorias.map((c) => {
            const produtos = db.produtos.filter((p) => p.categoriaId === c.id);
            const unidades = produtos.reduce((s, p) => s + Math.max(0, p.stock), 0);
            return (
              <Cartao key={c.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="h-10 w-10 shrink-0 rounded-lg" style={{ backgroundColor: c.cor }} aria-hidden />
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-semibold text-slate-900">{c.nome}</h2>
                      <p className="text-xs text-slate-500">
                        {produtos.length} produto(s) · {numero(unidades, 0)} un. em stock
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0">
                    <BotaoIcone rotulo={`Editar categoria ${c.nome}`} aoClicar={() => setForm({ categoria: c })} desativado={!podeEditar}>
                      <Pencil className="h-4 w-4" />
                    </BotaoIcone>
                    <BotaoIcone
                      rotulo={produtos.length > 0 ? "Não pode remover: existem produtos nesta categoria" : `Remover categoria ${c.nome}`}
                      aoClicar={() => setARemover(c)}
                      desativado={!podeEditar || produtos.length > 0}
                      perigo
                    >
                      <Trash2 className="h-4 w-4" />
                    </BotaoIcone>
                  </div>
                </div>
                {produtos.length > 0 && (
                  <p className="mt-3 line-clamp-2 text-xs text-slate-500">
                    {produtos
                      .slice(0, 4)
                      .map((p) => p.nome)
                      .join(", ")}
                    {produtos.length > 4 ? "…" : ""}
                  </p>
                )}
              </Cartao>
            );
          })}
        </div>
      )}

      {form && <CategoriaForm key={form.categoria?.id ?? "nova"} categoria={form.categoria} aoFechar={() => setForm(null)} guardar={guardarCategoria} />}

      <ConfirmarAcao
        aberto={!!aRemover}
        aoFechar={() => setARemover(null)}
        aoConfirmar={async () => {
          if (!aRemover) return;
          const r = await removerCategoria(aRemover.id);
          if (r.ok) toast.sucesso(`Categoria «${aRemover.nome}» removida.`);
          else toast.erro(r.erro);
        }}
        titulo="Remover categoria?"
        mensagem={`A categoria «${aRemover?.nome ?? ""}» será removida. Esta ação não pode ser anulada.`}
        textoConfirmar="Remover"
      />
    </>
  );
}

function CategoriaForm({
  categoria,
  aoFechar,
  guardar,
}: {
  categoria?: Categoria;
  aoFechar: () => void;
  guardar: ReturnType<typeof useStore>["guardarCategoria"];
}) {
  const toast = useToast();
  const [nome, setNome] = useState(categoria?.nome ?? "");
  const [cor, setCor] = useState(categoria?.cor ?? CORES[0]);
  const [erro, setErro] = useState("");
  const [erroGeral, setErroGeral] = useState("");

  async function aoSubmeter(ev: FormEvent) {
    ev.preventDefault();
    setErroGeral("");
    if (!nome.trim()) {
      setErro("Indique o nome da categoria.");
      return;
    }
    setErro("");
    const r = await guardar({ id: categoria?.id, nome, cor });
    if (!r.ok) {
      setErroGeral(r.erro);
      toast.erro(r.erro);
      return;
    }
    toast.sucesso(categoria ? "Categoria atualizada." : "Categoria criada.");
    aoFechar();
  }

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={categoria ? "Editar categoria" : "Nova categoria"}
      largura="sm"
      rodape={
        <>
          <Botao variante="secundario" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao type="submit" form="form-categoria">
            Guardar
          </Botao>
        </>
      }
    >
      <form id="form-categoria" onSubmit={aoSubmeter} noValidate className="space-y-4">
        {erroGeral && <Aviso tom="vermelho">{erroGeral}</Aviso>}
        <Campo rotulo="Nome da categoria" obrigatorio erro={erro}>
          {(p) => <Entrada {...p} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Bebidas" data-autofocus />}
        </Campo>
        <fieldset>
          <legend className="mb-1 block text-xs font-medium text-slate-700">Cor</legend>
          <div className="flex flex-wrap gap-2">
            {CORES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCor(c)}
                aria-label={`Cor ${c}`}
                aria-pressed={cor === c}
                className={`h-8 w-8 rounded-full ring-offset-2 ${cor === c ? "ring-2 ring-slate-900" : ""}`}
                style={{ backgroundColor: c }}
              />
            ))}
            <label className="flex items-center gap-2 text-xs text-slate-600">
              <input type="color" value={cor} onChange={(e) => setCor(e.target.value)} aria-label="Escolher outra cor" className="h-8 w-10 cursor-pointer rounded border border-slate-300" />
              Outra cor
            </label>
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}
