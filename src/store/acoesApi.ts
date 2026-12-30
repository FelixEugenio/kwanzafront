// Ações do store que, em modo API, falam com o servidor (Produtos, Vendas e Caixa).
// O servidor é a autoridade: preços, totais, impostos, números dos documentos e stock vêm dele; o front só mostra.

import type { Categoria, Cliente, Compra, Config, Despesa, Documento, Fornecedor, MetodoPagamento, MovStock, Pagamento, Papel, Permissao, Produto, Resultado, Utilizador } from "@/lib/types";
import { api, dec, mensagemErro, qtdTxt } from "@/services/api/http";
import { documentoDeApi, produtoDeApi } from "@/services/api/mapeadores";
import type { EntradaCompra, EntradaMovStock, EntradaVenda } from "./StoreProvider";

const ok = <T,>(dados: T): Resultado<T> => ({ ok: true, dados });
const erro = <T = undefined,>(msg: string): Resultado<T> => ({ ok: false, erro: msg });

export type Parte = "produtos" | "documentos" | "caixa" | "categorias" | "clientes" | "fornecedores" | "despesas" | "compras" | "stock" | "utilizadores" | "loja";

export interface ContextoApi {
  /** Produtos atuais (para a versão e o estado «ativo»). */
  produto(id: string): Produto | undefined;
  produtoPorCodigo(codigo: string): Produto | undefined;
  compra(id: string): Compra | undefined;
  recarregar(partes: Parte[]): Promise<void>;
}

const EXPRESS: MetodoPagamento[] = ["Multicaixa Express (QR)", "Multicaixa Express (Referência)"];

/** Multicaixa Express usa um gateway simulado do próprio front-end: o servidor não conhece essas cobranças. */
function validarMetodos(pagamentos: Pagamento[]): string | null {
  if (pagamentos.some((p) => EXPRESS.includes(p.metodo))) {
    return "Multicaixa Express ainda não está ligado ao servidor. Use Dinheiro, Transferência bancária ou Multicaixa (TPA).";
  }
  return null;
}

// A mesma tentativa (mesmo conteúdo) reutiliza a chave de idempotência durante 2 minutos: se a resposta se perder
// por falha de rede, repetir o pedido devolve a venda já criada em vez de a duplicar.
let tentativa: { assinatura: string; chave: string; ate: number } | null = null;
function chaveIdempotencia(assinatura: string): string {
  const agora = Date.now();
  if (tentativa && tentativa.assinatura === assinatura && tentativa.ate > agora) return tentativa.chave;
  tentativa = { assinatura, chave: crypto.randomUUID(), ate: agora + 120_000 };
  return tentativa.chave;
}
const limparTentativa = () => {
  tentativa = null;
};

function pagamentosApi(ps: Pagamento[]) {
  return ps.map((p) => ({ metodo: p.metodo, valor: dec(p.valor) }));
}

export function criarAcoesApi(ctx: ContextoApi) {
  return {
    async guardarProduto(p: Omit<Produto, "id"> & { id?: string }, imagem?: File | null): Promise<Resultado<Produto>> {
      try {
        const campos = {
          codigo: p.codigo.trim(), nome: p.nome.trim(), categoriaId: p.categoriaId || null, marca: p.marca, unidade: p.unidade, custo: dec(p.custo), preco: dec(p.preco),
          stockMinimo: qtdTxt(p.stockMinimo), fornecedorId: p.fornecedorId || null, taxaId: p.taxaId, ativo: p.ativo,
          codigosBarras: p.barras?.trim() ? [p.barras.trim()] : [],
        };
        let guardado: Produto;
        if (p.id) {
          const atual = ctx.produto(p.id);
          if (!atual?.versao) return erro("Produto desatualizado: recarregue a página.");
          const r = await api<{ id: string } & Record<string, unknown>>("PATCH", `/products/${p.id}`, { corpo: { ...campos, versao: atual.versao } });
          guardado = produtoDeApi(r as never);
          if (imagem) {
            const form = new FormData();
            form.append("imagem", imagem);
            guardado = produtoDeApi(await api<never>("PUT", `/products/${p.id}/image`, { form }));
          }
        } else if (imagem) {
          // Multipart: tudo vai como texto; listas repetem o campo.
          const form = new FormData();
          for (const [k, v] of Object.entries(campos)) {
            if (k === "codigosBarras") (v as string[]).forEach((c) => form.append("codigosBarras", c));
            else if (v !== null && v !== undefined) form.append(k, String(v));
          }
          if (p.stock > 0) form.append("stockInicial", qtdTxt(p.stock));
          form.append("imagem", imagem);
          guardado = produtoDeApi(await api<never>("POST", "/products", { form }));
        } else {
          guardado = produtoDeApi(await api<never>("POST", "/products", { corpo: { ...campos, ...(p.stock > 0 ? { stockInicial: qtdTxt(p.stock) } : {}) } }));
        }
        await ctx.recarregar(["produtos"]);
        return ok(guardado);
      } catch (e) {
        return erro(mensagemErro(e));
      }
    },

    async removerImagemProduto(id: string): Promise<Resultado> {
      try {
        await api("DELETE", `/products/${id}/image`);
        await ctx.recarregar(["produtos"]);
        return ok(undefined);
      } catch (e) {
        return erro(mensagemErro(e));
      }
    },

    async alternarProduto(id: string): Promise<Resultado> {
      const atual = ctx.produto(id);
      if (!atual?.versao) return erro("Produto desatualizado: recarregue a página.");
      try {
        await api("PATCH", `/products/${id}`, { corpo: { ativo: !atual.ativo, versao: atual.versao } });
        await ctx.recarregar(["produtos"]);
        return ok(undefined);
      } catch (e) {
        return erro(mensagemErro(e));
      }
    },

    async finalizarVenda(e: EntradaVenda): Promise<Resultado<Documento>> {
      const m = validarMetodos(e.pagamentos);
      if (m) return erro(m);
      const corpoBase = {
        tipo: e.tipo === "fatura" ? "FATURA" : "FATURA_RECIBO",
        clienteId: e.clienteId,
        itens: e.itens.map((i) => ({ produtoId: i.produtoId, qtd: qtdTxt(i.qtd), precoVisto: dec(ctx.produto(i.produtoId)?.preco ?? 0) })),
        desconto: dec(e.desconto),
        pagamentos: pagamentosApi(e.pagamentos),
        ...(e.pinGerente ? { pinGerente: e.pinGerente } : {}),
      };
      try {
        const r = await api<{ venda: never }>("POST", "/sales", { corpo: { ...corpoBase, idempotencyKey: chaveIdempotencia(JSON.stringify(corpoBase)) } });
        limparTentativa();
        const doc = documentoDeApi(r.venda);
        await ctx.recarregar(["produtos", "documentos", "caixa"]);
        return ok(doc);
      } catch (err) {
        return erro(mensagemErro(err));
      }
    },

    async registarRecibo(faturaId: string, pagamentos: Pagamento[]): Promise<Resultado<Documento>> {
      const m = validarMetodos(pagamentos);
      if (m) return erro(m);
      const corpoBase = { pagamentos: pagamentosApi(pagamentos) };
      try {
        const r = await api<{ venda: never }>("POST", `/sales/${faturaId}/receipts`, { corpo: { ...corpoBase, idempotencyKey: chaveIdempotencia(faturaId + JSON.stringify(corpoBase)) } });
        limparTentativa();
        const doc = documentoDeApi(r.venda);
        await ctx.recarregar(["documentos", "caixa"]);
        return ok(doc);
      } catch (err) {
        return erro(mensagemErro(err));
      }
    },

    async anularDocumento(id: string, motivo: string): Promise<Resultado<Documento>> {
      try {
        const nc = documentoDeApi(await api<never>("POST", `/sales/${id}/void`, { corpo: { motivo: motivo.trim() } }));
        await ctx.recarregar(["produtos", "documentos", "caixa"]);
        return ok(nc);
      } catch (err) {
        return erro(mensagemErro(err));
      }
    },

    async abrirCaixa(fundo: number): Promise<Resultado> {
      try {
        await api("POST", "/cash/open", { corpo: { fundoInicial: dec(fundo) } });
        await ctx.recarregar(["caixa"]);
        return ok(undefined);
      } catch (e) {
        return erro(mensagemErro(e));
      }
    },

    async fecharCaixa(contado: number, obs: string): Promise<Resultado<{ esperado: number; diferenca: number }>> {
      try {
        const r = await api<{ esperado: string; diferenca: string }>("POST", "/cash/close", { corpo: { contado: dec(contado), obs } });
        await ctx.recarregar(["caixa"]);
        return ok({ esperado: Number(r.esperado), diferenca: Number(r.diferenca) });
      } catch (e) {
        return erro(mensagemErro(e));
      }
    },

    async movimentoManualCaixa(tipo: "entrada" | "saida", valor: number, descricao: string): Promise<Resultado> {
      try {
        await api("POST", "/cash/movements", { corpo: { tipo, valor: dec(valor), descricao: descricao.trim() } });
        await ctx.recarregar(["caixa"]);
        return ok(undefined);
      } catch (e) {
        return erro(mensagemErro(e));
      }
    },
    // ── Catálogo ─────────────────────────────────────────────
    async guardarCategoria(c: Omit<Categoria, "id"> & { id?: string }): Promise<Resultado<Categoria>> {
      try {
        const corpo = { nome: c.nome.trim(), cor: c.cor };
        const r = c.id ? await api<Categoria>("PUT", `/categories/${c.id}`, { corpo }) : await api<Categoria>("POST", "/categories", { corpo });
        await ctx.recarregar(["categorias"]);
        return ok({ id: r.id, nome: r.nome, cor: r.cor });
      } catch (e) {
        return erro(mensagemErro(e));
      }
    },

    async removerCategoria(id: string): Promise<Resultado> {
      try {
        await api("DELETE", `/categories/${id}`);
        await ctx.recarregar(["categorias", "produtos"]);
        return ok(undefined);
      } catch (e) {
        return erro(mensagemErro(e));
      }
    },

    /** Importação em massa: cria cada linha pela API (PATCH se o código já existir). Não é atómica; devolve o que conseguiu. */
    async importarProdutos(linhas: Omit<Produto, "id">[]): Promise<Resultado<{ criados: number; atualizados: number }>> {
      let criados = 0;
      let atualizados = 0;
      try {
        for (const l of linhas) {
          const existente = ctx.produtoPorCodigo(l.codigo);
          const r = await this.guardarProduto(existente ? { ...l, id: existente.id } : l);
          if (!r.ok) throw new Error(`Linha «${l.codigo}»: ${r.erro}`);
          if (existente) atualizados++;
          else criados++;
        }
        return ok({ criados, atualizados });
      } catch (e) {
        await ctx.recarregar(["produtos"]);
        return erro(`${mensagemErro(e)} (já importados: ${criados} criados, ${atualizados} atualizados)`);
      }
    },

    // ── Pessoas ──────────────────────────────────────────────
    async guardarCliente(c: Omit<Cliente, "id" | "registadoEm"> & { id?: string }): Promise<Resultado<Cliente>> {
      try {
        const corpo = { nome: c.nome.trim(), nif: c.nif, telefone: c.telefone, email: c.email, endereco: c.endereco, obs: c.obs };
        const r = c.id ? await api<Cliente>("PUT", `/customers/${c.id}`, { corpo }) : await api<Cliente>("POST", "/customers", { corpo });
        await ctx.recarregar(["clientes"]);
        return ok({ id: r.id, nome: r.nome, nif: r.nif, telefone: r.telefone, email: r.email, endereco: r.endereco, obs: r.obs, registadoEm: r.registadoEm });
      } catch (e) {
        return erro(mensagemErro(e));
      }
    },

    async guardarFornecedor(f: Omit<Fornecedor, "id"> & { id?: string }): Promise<Resultado<Fornecedor>> {
      try {
        const corpo = { nome: f.nome.trim(), nif: f.nif, telefone: f.telefone, email: f.email, endereco: f.endereco, contacto: f.contacto };
        const r = f.id ? await api<Fornecedor>("PUT", `/suppliers/${f.id}`, { corpo }) : await api<Fornecedor>("POST", "/suppliers", { corpo });
        await ctx.recarregar(["fornecedores"]);
        return ok(r);
      } catch (e) {
        return erro(mensagemErro(e));
      }
    },

    // ── Stock ────────────────────────────────────────────────
    async movimentarStock(e: EntradaMovStock): Promise<Resultado<MovStock>> {
      try {
        // O servidor guarda a quantidade com sinal conforme o tipo; no ajuste a variação já vem assinada.
        await api("POST", "/stock/movements", {
          corpo: { produtoId: e.produtoId, tipo: e.tipo.toUpperCase(), local: e.local.toUpperCase(), quantidade: qtdTxt(e.qtd), motivo: e.motivo.trim() },
        });
        await ctx.recarregar(["produtos", "stock"]);
        return ok({ id: "", data: new Date().toISOString(), produtoId: e.produtoId, tipo: e.tipo, qtd: e.qtd, local: e.local, motivo: e.motivo, utilizadorId: "" });
      } catch (err) {
        return erro(mensagemErro(err));
      }
    },

    async transferirStock(produtoId: string, qtd: number, de: "loja" | "reserva", motivo: string): Promise<Resultado> {
      try {
        await api("POST", "/stock/transfers", { corpo: { produtoId, quantidade: qtdTxt(qtd), de, motivo } });
        await ctx.recarregar(["produtos", "stock"]);
        return ok(undefined);
      } catch (e) {
        return erro(mensagemErro(e));
      }
    },

    async inventarioFisico(contagens: { produtoId: string; contado: number }[], motivo: string): Promise<Resultado<{ ajustados: number }>> {
      try {
        const r = await api<{ ajustados?: number }>("POST", "/stock/count", { corpo: { contagens: contagens.map((c) => ({ produtoId: c.produtoId, contado: qtdTxt(c.contado) })), motivo } });
        await ctx.recarregar(["produtos", "stock"]);
        return ok({ ajustados: r.ajustados ?? contagens.length });
      } catch (e) {
        return erro(mensagemErro(e));
      }
    },

    // ── Compras ──────────────────────────────────────────────
    async guardarCompra(c: EntradaCompra): Promise<Resultado<Compra>> {
      try {
        const corpo = {
          fornecedorId: c.fornecedorId, referencia: c.referencia, data: c.data, desconto: dec(c.desconto), taxaId: c.taxaId,
          estado: c.estado === "rascunho" ? "RASCUNHO" : "PENDENTE",
          linhas: c.linhas.map((l) => ({ produtoId: l.produtoId, qtd: qtdTxt(l.qtd), custo: dec(l.custo) })),
        };
        const r = c.id ? await api<{ id: string }>("PUT", `/purchases/${c.id}`, { corpo }) : await api<{ id: string }>("POST", "/purchases", { corpo });
        // O servidor só aceita rascunho/pendente ao gravar; «guardar e receber» faz-se em dois passos (a receção atualiza o stock).
        if (c.estado === "recebida") {
          try {
            await api("POST", `/purchases/${r.id}/receive`);
          } catch (e) {
            await ctx.recarregar(["compras"]);
            return erro(`Compra guardada como pendente, mas a receção falhou: ${mensagemErro(e)}`);
          }
          await ctx.recarregar(["compras", "produtos", "stock"]);
          const rec = ctx.compra(r.id);
          return rec ? ok(rec) : erro("Compra recebida, mas não foi possível relê-la.");
        }
        await ctx.recarregar(["compras"]);
        const guardada = ctx.compra(r.id);
        return guardada ? ok(guardada) : erro("Compra guardada, mas não foi possível relê-la.");
      } catch (e) {
        return erro(mensagemErro(e));
      }
    },

    async receberCompra(id: string): Promise<Resultado<Compra>> {
      try {
        await api("POST", `/purchases/${id}/receive`);
        await ctx.recarregar(["compras", "produtos", "stock"]);
        const c = ctx.compra(id);
        return c ? ok(c) : erro("Compra recebida, mas não foi possível relê-la.");
      } catch (e) {
        return erro(mensagemErro(e));
      }
    },

    // ── Despesas ─────────────────────────────────────────────
    async guardarDespesa(d: Omit<Despesa, "id"> & { id?: string }): Promise<Resultado<Despesa>> {
      // O servidor só permite criar despesas (sem edição), para manter o rasto financeiro.
      if (d.id) return erro("As despesas registadas não podem ser editadas. Registe uma nova despesa se precisar de corrigir.");
      try {
        const metodoApi = d.metodo;
        const r = await api<{ id: string }>("POST", "/expenses", {
          corpo: { descricao: d.descricao.trim(), categoria: d.categoria.trim(), valor: dec(d.valor), data: d.data, metodo: metodoApi, obs: d.obs, pagaPelaCaixa: d.pagaPelaCaixa },
        });
        await ctx.recarregar(["despesas", "caixa"]);
        return ok({ ...d, id: r.id });
      } catch (e) {
        return erro(mensagemErro(e));
      }
    },

    // ── Administração ────────────────────────────────────────
    async guardarUtilizador(u: Omit<Utilizador, "id"> & { id?: string; password?: string }): Promise<Resultado<Utilizador>> {
      try {
        let r: { id: string };
        if (u.id) {
          r = await api<{ id: string }>("PATCH", `/users/${u.id}`, { corpo: { nome: u.nome.trim(), papel: u.papel, ativo: u.ativo } });
          if (u.password) await api("POST", `/users/${u.id}/reset-password`, { corpo: { password: u.password } });
        } else {
          if (!u.password) return erro("Defina uma palavra-passe inicial para o novo utilizador.");
          r = await api<{ id: string }>("POST", "/users", { corpo: { nome: u.nome.trim(), email: u.email.trim(), papel: u.papel, password: u.password } });
        }
        await ctx.recarregar(["utilizadores"]);
        return ok({ id: r.id, nome: u.nome, email: u.email, papel: u.papel, ativo: u.ativo });
      } catch (e) {
        return erro(mensagemErro(e));
      }
    },

    async definirPermissoes(papel: Papel, permissoes: Permissao[]): Promise<Resultado> {
      try {
        await api("PUT", `/users/roles/${papel}/permissions`, { corpo: { permissoes } });
        await ctx.recarregar(["utilizadores"]);
        return ok(undefined);
      } catch (e) {
        return erro(mensagemErro(e));
      }
    },

    async guardarConfig(c: Partial<Config>): Promise<Resultado> {
      try {
        const { nomeComercial, razaoSocial, nif, endereco, municipio, provincia, telefone, email, stockNegativo, pinGerente, ...definicoes } = c;
        const empresa: Record<string, string> = {};
        if (nomeComercial !== undefined) empresa.nome = nomeComercial;
        if (razaoSocial !== undefined) empresa.razaoSocial = razaoSocial;
        if (nif !== undefined) empresa.nif = nif;
        if (endereco !== undefined) empresa.endereco = endereco;
        if (municipio !== undefined) empresa.municipio = municipio;
        if (provincia !== undefined) empresa.provincia = provincia;
        if (telefone !== undefined) empresa.telefone = telefone;
        if (email !== undefined) empresa.email = email;
        await api("PUT", "/store", {
          corpo: { empresa, ...(stockNegativo !== undefined ? { stockNegativo } : {}), ...(pinGerente && /^\d{4,8}$/.test(pinGerente) ? { pinGerente } : {}), definicoes },
        });
        await ctx.recarregar(["loja"]);
        return ok(undefined);
      } catch (e) {
        return erro(mensagemErro(e));
      }
    },
  };
}
