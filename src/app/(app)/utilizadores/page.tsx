"use client";

import { useState } from "react";
import { LogIn, Pencil, Plus, RotateCcw } from "lucide-react";
import { useStore } from "@/store/StoreProvider";
import {
  Aviso,
  Botao,
  Campo,
  CabecalhoPagina,
  Cartao,
  CartaoCabecalho,
  Distintivo,
  Entrada,
  Interruptor,
  Modal,
  Seleccao,
  Tabela,
  TCabecalho,
  TCorpo,
  TD,
  TH,
  TR,
} from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { PAPEIS, PERMISSOES, PERMISSOES_PREDEFINIDAS, nomePapel } from "@/lib/permissions";
import type { Papel, Permissao, Utilizador } from "@/lib/types";
import { modoApi } from "@/services/api/config";

type Rascunho = { id?: string; nome: string; email: string; papel: Papel; ativo: boolean; password?: string };
const vazio: Rascunho = { nome: "", email: "", papel: "operador", ativo: true };

export default function PaginaUtilizadores() {
  const { db, utilizador, guardarUtilizador, definirPermissoes, mudarUtilizador, pode } = useStore();
  const toast = useToast();
  const [form, setForm] = useState<Rascunho | null>(null);
  const [erro, setErro] = useState("");
  const podeGerir = pode("utilizadores.gerir");

  const guardar = async () => {
    if (!form) return;
    const r = await guardarUtilizador(form);
    if (!r.ok) return setErro(r.erro);
    toast.sucesso(form.id ? "Utilizador atualizado." : "Utilizador criado.");
    setForm(null);
  };

  const alternarPermissao = async (papel: Papel, p: Permissao, ligado: boolean) => {
    const atuais = db.permissoes[papel] ?? [];
    const novas = ligado ? [...atuais, p] : atuais.filter((x) => x !== p);
    const r = await definirPermissoes(papel, novas);
    if (!r.ok) toast.erro(r.erro);
  };

  const restaurar = async () => {
    for (const papel of PAPEIS) {
      if (papel.id === "administrador") continue;
      await definirPermissoes(papel.id, PERMISSOES_PREDEFINIDAS[papel.id]);
    }
    toast.sucesso("Permissões predefinidas restauradas.");
  };

  return (
    <div>
      <CabecalhoPagina
        titulo="Utilizadores e Permissões"
        descricao="Gerir a equipa e o que cada perfil pode fazer na interface."
        acoes={
          <Botao
            onClick={() => {
              setErro("");
              setForm(vazio);
            }}
            disabled={!podeGerir}
          >
            <Plus className="h-4 w-4" /> Novo utilizador
          </Botao>
        }
      />
      <div className="mb-4">
        <Aviso tom="azul" titulo="Autenticação simulada">
          Nesta versão a seleção de perfil é simulada. A autenticação e as permissões reais serão aplicadas no servidor (Supabase) quando o backend existir; a interface apenas esconde ou desativa ações.
        </Aviso>
      </div>

      <Cartao className="mb-6">
        <CartaoCabecalho titulo="Equipa" />
        <Tabela>
          <TCabecalho>
            <tr>
              <TH>Nome</TH>
              <TH>E-mail</TH>
              <TH>Perfil</TH>
              <TH>Estado</TH>
              <TH direita>Ações</TH>
            </tr>
          </TCabecalho>
          <TCorpo>
            {db.utilizadores.map((u) => (
              <TR key={u.id}>
                <TD className="font-medium">
                  {u.nome} {u.id === utilizador.id && <Distintivo tom="verde">Sessão atual</Distintivo>}
                </TD>
                <TD>{u.email}</TD>
                <TD>{nomePapel(u.papel)}</TD>
                <TD>{u.ativo ? <Distintivo tom="verde">Ativo</Distintivo> : <Distintivo tom="cinza">Inativo</Distintivo>}</TD>
                <TD direita>
                  <div className="flex justify-end gap-1">
                    <Botao
                      tamanho="sm"
                      variante="secundario"
                      disabled={!u.ativo || u.id === utilizador.id}
                      onClick={() => {
                        mudarUtilizador(u.id);
                        toast.info(`Sessão simulada como ${u.nome}.`);
                      }}
                    >
                      <LogIn className="h-3.5 w-3.5" /> Entrar como
                    </Botao>
                    <Botao
                      tamanho="sm"
                      variante="fantasma"
                      disabled={!podeGerir}
                      aria-label={`Editar ${u.nome}`}
                      onClick={() => {
                        setErro("");
                        setForm({ id: u.id, nome: u.nome, email: u.email, papel: u.papel, ativo: u.ativo });
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" /> Editar
                    </Botao>
                  </div>
                </TD>
              </TR>
            ))}
          </TCorpo>
        </Tabela>
      </Cartao>

      <Cartao>
        <CartaoCabecalho
          titulo="Matriz de permissões"
          descricao="O perfil Administrador tem sempre acesso total."
          acao={
            <Botao tamanho="sm" variante="secundario" onClick={restaurar} disabled={!podeGerir}>
              <RotateCcw className="h-3.5 w-3.5" /> Restaurar predefinições
            </Botao>
          }
        />
        <Tabela>
          <TCabecalho>
            <tr>
              <TH>Permissão</TH>
              {PAPEIS.map((p) => (
                <TH key={p.id} className="text-center">
                  {p.nome}
                </TH>
              ))}
            </tr>
          </TCabecalho>
          <TCorpo>
            {PERMISSOES.map((perm) => (
              <TR key={perm.id}>
                <TD>{perm.nome}</TD>
                {PAPEIS.map((p) => (
                  <TD key={p.id} className="text-center">
                    <div className="flex justify-center">
                      <Interruptor
                        ligado={(db.permissoes[p.id] ?? []).includes(perm.id)}
                        rotulo={`${perm.nome} — ${p.nome}`}
                        aoMudar={(v) => (podeGerir && p.id !== "administrador" ? alternarPermissao(p.id, perm.id, v) : toast.aviso(p.id === "administrador" ? "As permissões do administrador não podem ser reduzidas." : "Sem permissão para alterar permissões."))}
                      />
                    </div>
                  </TD>
                ))}
              </TR>
            ))}
          </TCorpo>
        </Tabela>
      </Cartao>

      <Modal
        aberto={!!form}
        aoFechar={() => setForm(null)}
        titulo={form?.id ? "Editar utilizador" : "Novo utilizador"}
        rodape={
          <>
            <Botao variante="secundario" onClick={() => setForm(null)}>
              Cancelar
            </Botao>
            <Botao onClick={guardar}>Guardar</Botao>
          </>
        }
      >
        {form && (
          <div className="space-y-3">
            {erro && <Aviso tom="vermelho">{erro}</Aviso>}
            <Campo rotulo="Nome completo" obrigatorio>
              {(p) => <Entrada {...p} value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />}
            </Campo>
            <Campo rotulo="E-mail" obrigatorio>
              {(p) => <Entrada {...p} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}
            </Campo>
            {modoApi && (
              <Campo rotulo={form.id ? "Nova palavra-passe (opcional)" : "Palavra-passe inicial"} obrigatorio={!form.id} ajuda="Mínimo 10 caracteres, com pelo menos uma letra e um número.">
                {(p) => <Entrada {...p} type="password" autoComplete="new-password" value={form.password ?? ""} onChange={(e) => setForm({ ...form, password: e.target.value })} />}
              </Campo>
            )}
            <Campo rotulo="Perfil" obrigatorio>
              {(p) => (
                <Seleccao {...p} value={form.papel} onChange={(e) => setForm({ ...form, papel: e.target.value as Papel })}>
                  {PAPEIS.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.nome}
                    </option>
                  ))}
                </Seleccao>
              )}
            </Campo>
            <div className="flex items-center gap-3">
              <Interruptor ligado={form.ativo} aoMudar={(v) => setForm({ ...form, ativo: v })} rotulo="Utilizador ativo" />
              <span className="text-sm text-slate-700">Utilizador ativo</span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export type { Utilizador };
