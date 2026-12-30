"use client";

import { useState, type FormEvent } from "react";
import { modoApi } from "@/services/api/config";
import { useStore } from "@/store/StoreProvider";
import { useToast } from "@/components/ui/Toast";
import { Aviso, Botao, Campo, Entrada, Interruptor, Modal, Seleccao } from "@/components/ui";
import { UNIDADES } from "@/lib/constants";
import { lerCampoNumero } from "@/lib/formnum";
import type { Produto } from "@/lib/types";

interface Props {
  produto?: Produto;
  aoFechar: () => void;
}

export function ProdutoForm({ produto, aoFechar }: Props) {
  const { db, guardarProduto, pode } = useStore();
  const toast = useToast();
  const editar = !!produto;
  const podePrecos = !editar || pode("precos.alterar");

  const [f, setF] = useState({
    nome: produto?.nome ?? "",
    codigo: produto?.codigo ?? "",
    barras: produto?.barras ?? "",
    categoriaId: produto?.categoriaId ?? "",
    marca: produto?.marca ?? "",
    unidade: produto?.unidade ?? "un",
    custo: produto ? String(produto.custo) : "",
    preco: produto ? String(produto.preco) : "",
    stock: "0",
    stockMinimo: produto ? String(produto.stockMinimo) : "5",
    fornecedorId: produto?.fornecedorId ?? "",
    taxaId: produto?.taxaId ?? "",
    ativo: produto?.ativo ?? true,
  });
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState("");
  const [aGuardar, setAGuardar] = useState(false);
  const [imagem, setImagem] = useState<File | null>(null);
  const [erroImagem, setErroImagem] = useState("");

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));

  const unidades = UNIDADES.includes(f.unidade) ? UNIDADES : [...UNIDADES, f.unidade];

  function validar(): Record<string, string> {
    const e: Record<string, string> = {};
    if (!f.nome.trim()) e.nome = "Indique o nome do produto.";
    if (!f.codigo.trim()) e.codigo = "Indique o código interno.";
    if (!f.categoriaId) e.categoriaId = "Selecione a categoria.";
    if (!f.fornecedorId) e.fornecedorId = "Selecione o fornecedor principal.";
    if (!f.taxaId) e.taxaId = "Selecione a taxa de imposto aplicável.";
    const custo = lerCampoNumero(f.custo);
    const preco = lerCampoNumero(f.preco);
    const minimo = lerCampoNumero(f.stockMinimo);
    if (Number.isNaN(custo) || custo < 0) e.custo = "Indique um preço de custo válido (0 ou mais).";
    if (Number.isNaN(preco) || preco < 0) e.preco = "Indique um preço de venda válido (0 ou mais).";
    if (Number.isNaN(minimo) || minimo < 0) e.stockMinimo = "Indique um stock mínimo válido (0 ou mais).";
    if (!editar) {
      const st = lerCampoNumero(f.stock);
      if (Number.isNaN(st) || st < 0) e.stock = "Indique um stock inicial válido (0 ou mais).";
    }
    return e;
  }

  async function aoSubmeter(ev: FormEvent) {
    ev.preventDefault();
    setErroGeral("");
    const e = validar();
    setErros(e);
    if (Object.keys(e).length > 0) return;
    setAGuardar(true);
    const r = await guardarProduto({
      id: produto?.id,
      nome: f.nome.trim(),
      codigo: f.codigo.trim(),
      barras: f.barras.trim(),
      categoriaId: f.categoriaId,
      marca: f.marca.trim(),
      unidade: f.unidade,
      custo: lerCampoNumero(f.custo),
      preco: lerCampoNumero(f.preco),
      stock: editar ? produto!.stock : lerCampoNumero(f.stock),
      stockReserva: produto?.stockReserva ?? 0,
      stockMinimo: lerCampoNumero(f.stockMinimo),
      fornecedorId: f.fornecedorId,
      taxaId: f.taxaId,
      ativo: f.ativo,
      imagemUrl: produto?.imagemUrl,
      versao: produto?.versao,
    }, imagem);
    setAGuardar(false);
    if (!r.ok) {
      setErroGeral(r.erro);
      toast.erro(r.erro);
      return;
    }
    toast.sucesso(editar ? "Produto atualizado com sucesso." : "Produto adicionado com sucesso.");
    aoFechar();
  }

  const preco = lerCampoNumero(f.preco);
  const custo = lerCampoNumero(f.custo);

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={editar ? "Editar produto" : "Adicionar produto"}
      descricao="Os campos marcados com * são obrigatórios."
      largura="lg"
      rodape={
        <>
          <Botao variante="secundario" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao type="submit" form="form-produto" aCarregar={aGuardar}>
            {editar ? "Guardar alterações" : "Adicionar produto"}
          </Botao>
        </>
      }
    >
      <form id="form-produto" onSubmit={aoSubmeter} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {erroGeral && (
          <div className="sm:col-span-2">
            <Aviso tom="vermelho">{erroGeral}</Aviso>
          </div>
        )}
        <Campo rotulo="Nome do produto" obrigatorio erro={erros.nome} className="sm:col-span-2">
          {(p) => <Entrada {...p} value={f.nome} onChange={(e) => set("nome", e.target.value)} placeholder="Ex.: Arroz Agulha 5 kg" data-autofocus />}
        </Campo>
        <Campo rotulo="Código interno" obrigatorio erro={erros.codigo}>
          {(p) => <Entrada {...p} value={f.codigo} onChange={(e) => set("codigo", e.target.value)} placeholder="Ex.: P031" />}
        </Campo>
        <Campo rotulo="Código de barras" erro={erros.barras} ajuda="Opcional. Pode ser lido com leitor de código de barras.">
          {(p) => <Entrada {...p} value={f.barras} onChange={(e) => set("barras", e.target.value)} inputMode="numeric" />}
        </Campo>
        <Campo rotulo="Categoria" obrigatorio erro={erros.categoriaId}>
          {(p) => (
            <Seleccao {...p} value={f.categoriaId} onChange={(e) => set("categoriaId", e.target.value)}>
              <option value="">Selecione…</option>
              {db.categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </Seleccao>
          )}
        </Campo>
        <Campo rotulo="Marca" erro={erros.marca}>
          {(p) => <Entrada {...p} value={f.marca} onChange={(e) => set("marca", e.target.value)} />}
        </Campo>
        {modoApi && (
          <Campo rotulo="Imagem do produto" ajuda={erroImagem || "JPEG, PNG ou WebP. Opcional."} erro={erroImagem || undefined}>
            {(p) => (
              <>
                {produto?.imagemUrl && !imagem && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={produto.imagemUrl} alt={`Imagem de ${produto.nome}`} className="mb-2 h-20 w-20 rounded-lg border border-slate-200 object-cover" />
                )}
                <input
                  {...p}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium"
                  onChange={(e) => {
                    const ficheiro = e.target.files?.[0] ?? null;
                    if (ficheiro && !["image/jpeg", "image/png", "image/webp"].includes(ficheiro.type)) {
                      setImagem(null);
                      setErroImagem("Formato não suportado. Use JPEG, PNG ou WebP.");
                      return;
                    }
                    setErroImagem("");
                    setImagem(ficheiro);
                  }}
                />
              </>
            )}
          </Campo>
        )}
        <Campo rotulo="Unidade de medida" erro={erros.unidade}>
          {(p) => (
            <Seleccao {...p} value={f.unidade} onChange={(e) => set("unidade", e.target.value)}>
              {unidades.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </Seleccao>
          )}
        </Campo>
        <Campo rotulo="Fornecedor principal" obrigatorio erro={erros.fornecedorId}>
          {(p) => (
            <Seleccao {...p} value={f.fornecedorId} onChange={(e) => set("fornecedorId", e.target.value)}>
              <option value="">Selecione…</option>
              {db.fornecedores.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.nome}
                </option>
              ))}
            </Seleccao>
          )}
        </Campo>
        <Campo rotulo="Preço de custo (Kz)" obrigatorio erro={erros.custo} ajuda={!podePrecos ? "Sem permissão para alterar preços." : undefined}>
          {(p) => <Entrada {...p} type="number" min={0} step="0.01" value={f.custo} onChange={(e) => set("custo", e.target.value)} disabled={!podePrecos} />}
        </Campo>
        <Campo rotulo="Preço de venda (Kz, imposto incluído)" obrigatorio erro={erros.preco} ajuda={!podePrecos ? "Sem permissão para alterar preços." : undefined}>
          {(p) => <Entrada {...p} type="number" min={0} step="0.01" value={f.preco} onChange={(e) => set("preco", e.target.value)} disabled={!podePrecos} />}
        </Campo>
        {!Number.isNaN(preco) && !Number.isNaN(custo) && preco < custo && (
          <div className="sm:col-span-2">
            <Aviso tom="amarelo">O preço de venda é inferior ao preço de custo. Confirme se pretende vender com prejuízo.</Aviso>
          </div>
        )}
        <Campo rotulo="Taxa de imposto" obrigatorio erro={erros.taxaId} ajuda="Cada produto pode ter uma taxa diferente. Configure as taxas conforme a legislação aplicável.">
          {(p) => (
            <Seleccao {...p} value={f.taxaId} onChange={(e) => set("taxaId", e.target.value)}>
              <option value="">Selecione…</option>
              {db.taxas.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome} ({t.percentagem}%)
                </option>
              ))}
            </Seleccao>
          )}
        </Campo>
        <Campo rotulo="Stock mínimo" obrigatorio erro={erros.stockMinimo} ajuda="Abaixo deste valor o produto aparece como «Stock baixo».">
          {(p) => <Entrada {...p} type="number" min={0} step="any" value={f.stockMinimo} onChange={(e) => set("stockMinimo", e.target.value)} />}
        </Campo>
        {!editar ? (
          <Campo rotulo="Stock inicial (loja)" erro={erros.stock} ajuda="Fica registado como movimento de entrada.">
            {(p) => <Entrada {...p} type="number" min={0} step="any" value={f.stock} onChange={(e) => set("stock", e.target.value)} />}
          </Campo>
        ) : (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
            Stock atual: <strong>{produto!.stock}</strong> na loja e <strong>{produto!.stockReserva}</strong> na reserva. Para alterar o stock use o módulo{" "}
            <strong>Stock e Armazém</strong>, onde fica registado o movimento.
          </div>
        )}
        <div className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 sm:col-span-2">
          <div>
            <p className="text-sm font-medium text-slate-800">Produto ativo</p>
            <p className="text-xs text-slate-500">Produtos inativos não aparecem no ponto de venda.</p>
          </div>
          <Interruptor ligado={f.ativo} aoMudar={(v) => set("ativo", v)} rotulo="Produto ativo" />
        </div>
      </form>
    </Modal>
  );
}
