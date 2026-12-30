"use client";

import { useMemo, useState } from "react";
import { Banknote, Download, Eye, Gauge, Pencil, Plus, Power, Upload, PackageSearch } from "lucide-react";
import { useStore } from "@/store/StoreProvider";
import { useToast } from "@/components/ui/Toast";
import {
  Botao,
  Cartao,
  CabecalhoPagina,
  CampoPesquisa,
  Campo,
  ConfirmarAcao,
  Distintivo,
  Entrada,
  EstadoVazio,
  Modal,
  Paginacao,
  Seleccao,
  Tabela,
  TCabecalho,
  TCorpo,
  TD,
  TH,
  TR,
  usePaginacao,
} from "@/components/ui";
import { BotaoIcone } from "@/components/produtos/BotaoIcone";
import { DistintivoStock } from "@/components/produtos/DistintivoStock";
import { ProdutoForm } from "@/components/produtos/ProdutoForm";
import { ProdutoDetalhe } from "@/components/produtos/ProdutoDetalhe";
import { ImportarProdutos } from "@/components/produtos/ImportarProdutos";
import { descarregarCsv, paraCsv } from "@/lib/csv";
import { hojeChave, kz, normalizar, numero } from "@/lib/format";
import { lerCampoNumero } from "@/lib/formnum";
import { useParametroUrl } from "@/lib/hooks";
import { estadoStock, nomeCategoria, nomeFornecedor } from "@/lib/selectors";
import type { Produto } from "@/lib/types";

type FiltroEstado = "todos" | "ativo" | "inativo" | "baixo" | "esgotado";

export default function ProdutosPage() {
  const { db, pode, alternarProduto, guardarProduto } = useStore();
  const toast = useToast();
  const podeEditar = pode("produtos.editar");
  const podePrecos = pode("precos.alterar");

  const [q, setQ] = useState(useParametroUrl("q"));
  const [cat, setCat] = useState("");
  const [estado, setEstado] = useState<FiltroEstado>("todos");
  const [form, setForm] = useState<{ produto?: Produto } | null>(null);
  const [detalheId, setDetalheId] = useState<string | null>(null);
  const [rapido, setRapido] = useState<{ id: string; campo: "preco" | "stockMinimo" } | null>(null);
  const [aAlternar, setAAlternar] = useState<Produto | null>(null);
  const [importar, setImportar] = useState(false);

  const filtrados = useMemo(() => {
    const t = normalizar(q.trim());
    return db.produtos
      .filter((p) => {
        if (t && !(normalizar(p.nome).includes(t) || p.codigo.toLowerCase().includes(t) || p.barras.includes(t) || normalizar(p.marca).includes(t))) return false;
        if (cat && p.categoriaId !== cat) return false;
        if (estado === "ativo" && !p.ativo) return false;
        if (estado === "inativo" && p.ativo) return false;
        if (estado === "baixo" && estadoStock(p) !== "baixo") return false;
        if (estado === "esgotado" && estadoStock(p) !== "esgotado") return false;
        return true;
      })
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
  }, [db.produtos, q, cat, estado]);

  const pag = usePaginacao(filtrados, 10);

  const nBaixos = db.produtos.filter((p) => p.ativo && estadoStock(p) === "baixo").length;
  const nEsgotados = db.produtos.filter((p) => p.ativo && estadoStock(p) === "esgotado").length;

  function exportar() {
    const csv = paraCsv(
      ["codigo", "nome", "categoria", "marca", "unidade", "custo", "preco", "stock", "stock_minimo", "codigo_barras", "fornecedor", "taxa", "ativo"],
      filtrados.map((p) => [
        p.codigo,
        p.nome,
        nomeCategoria(db, p.categoriaId),
        p.marca,
        p.unidade,
        p.custo,
        p.preco,
        p.stock,
        p.stockMinimo,
        p.barras,
        nomeFornecedor(db, p.fornecedorId),
        db.taxas.find((t) => t.id === p.taxaId)?.nome ?? "",
        p.ativo ? "sim" : "nao",
      ]),
    );
    descarregarCsv(`produtos-${hojeChave()}.csv`, csv);
    toast.sucesso(`Lista exportada (${filtrados.length} produtos).`);
  }

  const produtoRapido = rapido ? db.produtos.find((p) => p.id === rapido.id) : undefined;
  const detalheProduto = detalheId ? db.produtos.find((p) => p.id === detalheId) : undefined;

  return (
    <>
      <CabecalhoPagina
        titulo="Produtos"
        descricao="Catálogo de produtos, preços e níveis de stock."
        acoes={
          <>
            <Botao variante="secundario" onClick={exportar} disabled={filtrados.length === 0}>
              <Download className="h-4 w-4" /> Exportar CSV
            </Botao>
            <Botao variante="secundario" onClick={() => setImportar(true)} disabled={!podeEditar} title={podeEditar ? undefined : "Sem permissão para editar produtos"}>
              <Upload className="h-4 w-4" /> Importar CSV
            </Botao>
            <Botao onClick={() => setForm({})} disabled={!podeEditar} title={podeEditar ? undefined : "Sem permissão para editar produtos"}>
              <Plus className="h-4 w-4" /> Adicionar produto
            </Botao>
          </>
        }
      />

      {(nEsgotados > 0 || nBaixos > 0) && (
        <div className="mb-4 flex flex-wrap gap-2">
          {nEsgotados > 0 && (
            <button onClick={() => setEstado("esgotado")} className="rounded-full">
              <Distintivo tom="vermelho">{nEsgotados} produto(s) esgotado(s)</Distintivo>
            </button>
          )}
          {nBaixos > 0 && (
            <button onClick={() => setEstado("baixo")} className="rounded-full">
              <Distintivo tom="amarelo">{nBaixos} produto(s) com stock baixo</Distintivo>
            </button>
          )}
        </div>
      )}

      <Cartao>
        <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_200px_200px]">
          <CampoPesquisa valor={q} aoMudar={setQ} placeholder="Pesquisar por nome, código ou código de barras…" rotulo="Pesquisar produtos" />
          <Seleccao value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filtrar por categoria">
            <option value="">Todas as categorias</option>
            {db.categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </Seleccao>
          <Seleccao value={estado} onChange={(e) => setEstado(e.target.value as FiltroEstado)} aria-label="Filtrar por estado">
            <option value="todos">Todos os estados</option>
            <option value="ativo">Ativos</option>
            <option value="inativo">Inativos</option>
            <option value="baixo">Stock baixo</option>
            <option value="esgotado">Esgotados</option>
          </Seleccao>
        </div>

        {filtrados.length === 0 ? (
          <EstadoVazio
            icone={<PackageSearch className="h-6 w-6" />}
            titulo="Nenhum produto encontrado"
            descricao={db.produtos.length === 0 ? "Ainda não existem produtos. Adicione o primeiro produto ou importe uma lista em CSV." : "Experimente alterar a pesquisa ou os filtros."}
            acao={
              <Botao
                variante="secundario"
                onClick={() => {
                  setQ("");
                  setCat("");
                  setEstado("todos");
                }}
              >
                Limpar filtros
              </Botao>
            }
          />
        ) : (
          <>
            <Tabela>
              <TCabecalho>
                <tr>
                  <TH>Produto</TH>
                  <TH>Código / Barras</TH>
                  <TH>Categoria</TH>
                  <TH direita>Custo</TH>
                  <TH direita>Preço</TH>
                  <TH direita>Stock</TH>
                  <TH>Estado</TH>
                  <TH direita>Ações</TH>
                </tr>
              </TCabecalho>
              <TCorpo>
                {pag.visiveis.map((p) => (
                  <TR key={p.id} aoClicar={() => setDetalheId(p.id)} className={p.ativo ? "" : "opacity-60"}>
                    <TD>
                      <p className="font-medium text-slate-900">{p.nome}</p>
                      <p className="text-xs text-slate-500">
                        {p.marca || "Sem marca"} · {p.unidade}
                      </p>
                    </TD>
                    <TD>
                      <p>{p.codigo}</p>
                      <p className="text-xs text-slate-500">{p.barras || "—"}</p>
                    </TD>
                    <TD>{nomeCategoria(db, p.categoriaId)}</TD>
                    <TD direita>{kz(p.custo)}</TD>
                    <TD direita className="font-semibold">
                      {kz(p.preco)}
                    </TD>
                    <TD direita>
                      <div className="flex flex-col items-end gap-1">
                        <span>
                          {numero(p.stock, p.stock % 1 ? 2 : 0)} <span className="text-xs text-slate-500">(mín. {numero(p.stockMinimo, p.stockMinimo % 1 ? 2 : 0)})</span>
                        </span>
                        <DistintivoStock produto={p} />
                      </div>
                    </TD>
                    <TD>{p.ativo ? <Distintivo tom="verde">Ativo</Distintivo> : <Distintivo tom="cinza">Inativo</Distintivo>}</TD>
                    <TD direita>
                      <div className="flex justify-end gap-0.5">
                        <BotaoIcone rotulo="Consultar detalhes" aoClicar={() => setDetalheId(p.id)}>
                          <Eye className="h-4 w-4" />
                        </BotaoIcone>
                        <BotaoIcone rotulo="Editar produto" aoClicar={() => setForm({ produto: p })} desativado={!podeEditar}>
                          <Pencil className="h-4 w-4" />
                        </BotaoIcone>
                        <BotaoIcone rotulo="Alterar preço" aoClicar={() => setRapido({ id: p.id, campo: "preco" })} desativado={!podePrecos}>
                          <Banknote className="h-4 w-4" />
                        </BotaoIcone>
                        <BotaoIcone rotulo="Definir stock mínimo" aoClicar={() => setRapido({ id: p.id, campo: "stockMinimo" })} desativado={!podeEditar}>
                          <Gauge className="h-4 w-4" />
                        </BotaoIcone>
                        <BotaoIcone rotulo={p.ativo ? "Desativar produto" : "Ativar produto"} aoClicar={() => setAAlternar(p)} desativado={!podeEditar} perigo={p.ativo}>
                          <Power className="h-4 w-4" />
                        </BotaoIcone>
                      </div>
                    </TD>
                  </TR>
                ))}
              </TCorpo>
            </Tabela>
            <Paginacao {...pag} />
          </>
        )}
      </Cartao>

      {form && <ProdutoForm key={form.produto?.id ?? "novo"} produto={form.produto} aoFechar={() => setForm(null)} />}
      {importar && <ImportarProdutos aoFechar={() => setImportar(false)} />}
      {detalheProduto && (
        <ProdutoDetalhe
          produtoId={detalheProduto.id}
          aoFechar={() => setDetalheId(null)}
          aoEditar={
            podeEditar
              ? () => {
                  setDetalheId(null);
                  setForm({ produto: detalheProduto });
                }
              : undefined
          }
        />
      )}
      {produtoRapido && rapido && (
        <EdicaoRapida
          key={`${produtoRapido.id}-${rapido.campo}`}
          produto={produtoRapido}
          campo={rapido.campo}
          aoFechar={() => setRapido(null)}
          aoGuardar={async (valor) => {
            const r = await guardarProduto({ ...produtoRapido, [rapido.campo]: valor });
            if (!r.ok) {
              toast.erro(r.erro);
              return false;
            }
            toast.sucesso(rapido.campo === "preco" ? "Preço atualizado." : "Stock mínimo atualizado.");
            return true;
          }}
        />
      )}
      <ConfirmarAcao
        aberto={!!aAlternar}
        aoFechar={() => setAAlternar(null)}
        aoConfirmar={async () => {
          if (!aAlternar) return;
          const r = await alternarProduto(aAlternar.id);
          if (r && !r.ok) return toast.erro(r.erro);
          toast.sucesso(aAlternar.ativo ? `«${aAlternar.nome}» foi desativado.` : `«${aAlternar.nome}» foi ativado.`);
        }}
        titulo={aAlternar?.ativo ? "Desativar produto?" : "Ativar produto?"}
        mensagem={
          aAlternar?.ativo
            ? `«${aAlternar?.nome}» deixará de aparecer no ponto de venda. Pode voltar a ativá-lo quando quiser.`
            : `«${aAlternar?.nome}» voltará a estar disponível para venda.`
        }
        textoConfirmar={aAlternar?.ativo ? "Desativar" : "Ativar"}
        perigo={!!aAlternar?.ativo}
      />
    </>
  );
}

function EdicaoRapida({
  produto,
  campo,
  aoFechar,
  aoGuardar,
}: {
  produto: Produto;
  campo: "preco" | "stockMinimo";
  aoFechar: () => void;
  aoGuardar: (valor: number) => boolean | Promise<boolean>;
}) {
  const [valor, setValor] = useState(String(produto[campo]));
  const [erro, setErro] = useState("");
  const eh_preco = campo === "preco";

  function guardar() {
    const n = lerCampoNumero(valor);
    if (Number.isNaN(n) || n < 0) {
      setErro(eh_preco ? "Indique um preço válido (0 ou mais)." : "Indique um stock mínimo válido (0 ou mais).");
      return;
    }
    void Promise.resolve(aoGuardar(n)).then((v) => v && aoFechar());
  }

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={eh_preco ? "Alterar preço de venda" : "Definir stock mínimo"}
      descricao={produto.nome}
      largura="sm"
      rodape={
        <>
          <Botao variante="secundario" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao onClick={guardar}>Guardar</Botao>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          guardar();
        }}
      >
        <Campo
          rotulo={eh_preco ? "Novo preço de venda (Kz, imposto incluído)" : "Novo stock mínimo"}
          erro={erro}
          ajuda={eh_preco ? `Preço atual: ${kz(produto.preco)}. Custo: ${kz(produto.custo)}.` : `Stock mínimo atual: ${produto.stockMinimo}.`}
        >
          {(p) => <Entrada {...p} type="number" min={0} step={eh_preco ? "0.01" : "any"} value={valor} onChange={(e) => setValor(e.target.value)} data-autofocus />}
        </Campo>
      </form>
    </Modal>
  );
}
