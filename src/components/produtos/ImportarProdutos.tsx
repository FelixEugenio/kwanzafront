"use client";

import { useMemo, useRef, useState } from "react";
import { Download, FileUp } from "lucide-react";
import { useStore } from "@/store/StoreProvider";
import { useToast } from "@/components/ui/Toast";
import { Aviso, Botao, Distintivo, Modal, Tabela, TCabecalho, TCorpo, TD, TH, TR } from "@/components/ui";
import { descarregarCsv, lerCsv, lerNumero, paraCsv } from "@/lib/csv";
import { kz, normalizar } from "@/lib/format";
import type { Produto } from "@/lib/types";

const COLUNAS_MODELO = [
  "codigo",
  "nome",
  "categoria",
  "marca",
  "unidade",
  "custo",
  "preco",
  "stock",
  "stock_minimo",
  "codigo_barras",
  "fornecedor",
  "taxa",
  "ativo",
];

const ALIAS: Record<string, string[]> = {
  codigo: ["codigo", "codigo_interno"],
  nome: ["nome", "produto"],
  categoria: ["categoria"],
  marca: ["marca"],
  unidade: ["unidade", "unidade_de_medida"],
  custo: ["custo", "preco_custo", "preco_de_custo"],
  preco: ["preco", "preco_venda", "preco_de_venda"],
  stock: ["stock", "quantidade", "stock_inicial"],
  stock_minimo: ["stock_minimo", "minimo"],
  codigo_barras: ["codigo_barras", "barras", "codigo_de_barras"],
  fornecedor: ["fornecedor", "fornecedor_principal"],
  taxa: ["taxa", "taxa_imposto", "imposto"],
  ativo: ["ativo", "estado"],
};

const OBRIGATORIAS = ["codigo", "nome", "categoria", "custo", "preco", "taxa", "fornecedor"];

interface LinhaAnalisada {
  linha: number;
  dados?: Omit<Produto, "id">;
  erros: string[];
  existente: boolean;
}

const chaveCab = (h: string) => normalizar(h).trim().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

export function ImportarProdutos({ aoFechar }: { aoFechar: () => void }) {
  const { db, importarProdutos } = useStore();
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [nomeFicheiro, setNomeFicheiro] = useState("");
  const [erroFicheiro, setErroFicheiro] = useState("");
  const [bruto, setBruto] = useState<string[][] | null>(null);
  const [aImportar, setAImportar] = useState(false);

  const analise = useMemo<LinhaAnalisada[] | null>(() => {
    if (!bruto || bruto.length < 2) return null;
    const cab = bruto[0].map(chaveCab);
    const idx: Record<string, number> = {};
    for (const [campo, nomes] of Object.entries(ALIAS)) {
      const i = cab.findIndex((h) => nomes.includes(h));
      if (i >= 0) idx[campo] = i;
    }
    const lista: LinhaAnalisada[] = [];
    const codigosFicheiro = new Set<string>();
    const barrasFicheiro = new Set<string>();
    const val = (r: string[], campo: string) => (idx[campo] !== undefined ? (r[idx[campo]] ?? "").trim() : "");

    bruto.slice(1, 501).forEach((r, n) => {
      const erros: string[] = [];
      const linha = n + 2;
      const codigo = val(r, "codigo");
      const nome = val(r, "nome");
      if (!codigo) erros.push("Código interno em falta.");
      if (!nome) erros.push("Nome em falta.");
      if (codigo) {
        const k = codigo.toLowerCase();
        if (codigosFicheiro.has(k)) erros.push("Código repetido no ficheiro.");
        codigosFicheiro.add(k);
      }

      const catNome = val(r, "categoria");
      const cat = db.categorias.find((c) => normalizar(c.nome) === normalizar(catNome));
      if (!catNome) erros.push("Categoria em falta.");
      else if (!cat) erros.push(`Categoria «${catNome}» não existe.`);

      const fornNome = val(r, "fornecedor");
      const forn = db.fornecedores.find((f) => normalizar(f.nome) === normalizar(fornNome));
      if (!fornNome) erros.push("Fornecedor em falta.");
      else if (!forn) erros.push(`Fornecedor «${fornNome}» não existe.`);

      const taxaTxt = val(r, "taxa");
      const taxaNum = lerNumero(taxaTxt.replace("%", ""));
      const taxa = db.taxas.find((t) => normalizar(t.nome) === normalizar(taxaTxt)) ?? (!Number.isNaN(taxaNum) ? db.taxas.find((t) => t.percentagem === taxaNum) : undefined);
      if (!taxaTxt) erros.push("Taxa de imposto em falta.");
      else if (!taxa) erros.push(`Taxa «${taxaTxt}» não existe (use o nome ou a percentagem de uma taxa configurada).`);

      const custo = lerNumero(val(r, "custo"));
      const preco = lerNumero(val(r, "preco"));
      if (Number.isNaN(custo) || custo < 0) erros.push("Preço de custo inválido.");
      if (Number.isNaN(preco) || preco < 0) erros.push("Preço de venda inválido.");

      const stockTxt = val(r, "stock");
      const stock = stockTxt === "" ? 0 : lerNumero(stockTxt);
      if (Number.isNaN(stock) || stock < 0) erros.push("Stock inválido.");
      const minTxt = val(r, "stock_minimo");
      const minimo = minTxt === "" ? 0 : lerNumero(minTxt);
      if (Number.isNaN(minimo) || minimo < 0) erros.push("Stock mínimo inválido.");

      const barras = val(r, "codigo_barras");
      if (barras) {
        if (barrasFicheiro.has(barras)) erros.push("Código de barras repetido no ficheiro.");
        barrasFicheiro.add(barras);
        const outro = db.produtos.find((p) => p.barras === barras && p.codigo.toLowerCase() !== codigo.toLowerCase());
        if (outro) erros.push(`Código de barras já usado pelo produto «${outro.nome}».`);
      }

      const ativoTxt = normalizar(val(r, "ativo"));
      let ativo = true;
      if (ativoTxt !== "") {
        if (["sim", "ativo", "1", "true", "s"].includes(ativoTxt)) ativo = true;
        else if (["nao", "inativo", "0", "false", "n"].includes(ativoTxt)) ativo = false;
        else erros.push("Valor de «ativo» inválido (use sim ou não).");
      }

      const existente = !!codigo && db.produtos.some((p) => p.codigo.toLowerCase() === codigo.toLowerCase());
      lista.push({
        linha,
        erros,
        existente,
        dados:
          erros.length === 0 && cat && forn && taxa
            ? {
                codigo,
                nome,
                categoriaId: cat.id,
                marca: val(r, "marca"),
                unidade: val(r, "unidade") || "un",
                custo,
                preco,
                stock,
                stockReserva: 0,
                stockMinimo: minimo,
                barras,
                fornecedorId: forn.id,
                taxaId: taxa.id,
                ativo,
              }
            : undefined,
      });
    });
    return lista;
  }, [bruto, db.categorias, db.fornecedores, db.taxas, db.produtos]);

  async function aoEscolher(ev: React.ChangeEvent<HTMLInputElement>) {
    const f = ev.target.files?.[0];
    setErroFicheiro("");
    setBruto(null);
    if (!f) return;
    setNomeFicheiro(f.name);
    if (f.size > 2_000_000) {
      setErroFicheiro("O ficheiro é demasiado grande (máximo 2 MB).");
      return;
    }
    try {
      const texto = await f.text();
      const linhas = lerCsv(texto);
      if (linhas.length < 2) {
        setErroFicheiro("O ficheiro está vazio ou só tem o cabeçalho.");
        return;
      }
      const cab = linhas[0].map(chaveCab);
      const em_falta = OBRIGATORIAS.filter((c) => !cab.some((h) => ALIAS[c].includes(h)));
      if (em_falta.length > 0) {
        setErroFicheiro(`Faltam colunas obrigatórias no cabeçalho: ${em_falta.join(", ")}. Descarregue o modelo para ver o formato esperado.`);
        return;
      }
      setBruto(linhas);
    } catch {
      setErroFicheiro("Não foi possível ler o ficheiro. Confirme que é um CSV válido.");
    }
  }

  function descarregarModelo() {
    const csv = paraCsv(COLUNAS_MODELO, [
      ["P101", "Arroz Parboilizado 1 kg", "Mercearia", "Dona Rosa", "pacote", 1100, 1500, 20, 8, "6001234500001", db.fornecedores[0]?.nome ?? "", db.taxas[0]?.nome ?? "", "sim"],
      ["P102", "Água com Gás 500 ml", "Bebidas", "Fonte Clara", "garrafa", 200, 330, 36, 12, "", db.fornecedores[0]?.nome ?? "", db.taxas[0]?.nome ?? "", "sim"],
    ]);
    descarregarCsv("modelo-importacao-produtos.csv", csv);
  }

  const validas = analise?.filter((l) => l.dados) ?? [];
  const comErros = analise?.filter((l) => !l.dados) ?? [];

  async function confirmar() {
    if (validas.length === 0) return;
    setAImportar(true);
    const r = await importarProdutos(validas.map((l) => l.dados!));
    setAImportar(false);
    if (!r.ok) {
      toast.erro(r.erro);
      return;
    }
    toast.sucesso(`Importação concluída: ${r.dados.criados} produto(s) criado(s) e ${r.dados.atualizados} atualizado(s).`);
    aoFechar();
  }

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo="Importar produtos por CSV"
      descricao="Valide o ficheiro e reveja a pré-visualização antes de importar."
      largura="xl"
      rodape={
        <>
          <Botao variante="secundario" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao onClick={confirmar} disabled={validas.length === 0} aCarregar={aImportar}>
            {validas.length > 0 ? `Importar ${validas.length} produto(s) válido(s)` : "Importar"}
          </Botao>
        </>
      }
    >
      <div className="space-y-4">
        <Aviso tom="azul" titulo="Formato esperado">
          <p>
            Ficheiro CSV (separador «;» ou «,») com cabeçalho. Colunas: <code>{COLUNAS_MODELO.join(", ")}</code>.
          </p>
          <p className="mt-1">
            Obrigatórias: código, nome, categoria, custo, preço, taxa e fornecedor. A categoria, o fornecedor e a taxa têm de existir (use o nome; na taxa pode usar a percentagem). Se o código já existir, o produto é{" "}
            <strong>atualizado</strong> (o stock existente não é alterado; altere-o no módulo Stock e Armazém).
          </p>
        </Aviso>

        <div className="flex flex-wrap items-center gap-2">
          <Botao variante="secundario" onClick={descarregarModelo}>
            <Download className="h-4 w-4" /> Descarregar modelo CSV
          </Botao>
          <Botao onClick={() => inputRef.current?.click()}>
            <FileUp className="h-4 w-4" /> Escolher ficheiro CSV
          </Botao>
          <input ref={inputRef} type="file" accept=".csv,text/csv" onChange={aoEscolher} className="sr-only" aria-label="Ficheiro CSV de produtos" />
          {nomeFicheiro && <span className="text-sm text-slate-600">{nomeFicheiro}</span>}
        </div>

        {erroFicheiro && <Aviso tom="vermelho">{erroFicheiro}</Aviso>}

        {analise && (
          <>
            <div className="flex flex-wrap gap-2 text-sm">
              <Distintivo tom="verde">{validas.length} linha(s) válida(s)</Distintivo>
              <Distintivo tom={comErros.length ? "vermelho" : "cinza"}>{comErros.length} linha(s) com erros</Distintivo>
              {analise.length >= 500 && <Distintivo tom="amarelo">Analisadas as primeiras 500 linhas</Distintivo>}
            </div>
            <div className="max-h-[40vh] overflow-auto rounded-lg border border-slate-200">
              <Tabela>
                <TCabecalho>
                  <tr>
                    <TH>Linha</TH>
                    <TH>Resultado</TH>
                    <TH>Código</TH>
                    <TH>Nome</TH>
                    <TH direita>Custo</TH>
                    <TH direita>Preço</TH>
                    <TH>Observações</TH>
                  </tr>
                </TCabecalho>
                <TCorpo>
                  {analise.slice(0, 100).map((l) => (
                    <TR key={l.linha} className={l.dados ? "" : "bg-red-50/50"}>
                      <TD>{l.linha}</TD>
                      <TD>
                        {l.dados ? <Distintivo tom={l.existente ? "azul" : "verde"}>{l.existente ? "Atualizar" : "Novo"}</Distintivo> : <Distintivo tom="vermelho">Erro</Distintivo>}
                      </TD>
                      <TD>{l.dados?.codigo ?? "—"}</TD>
                      <TD>{l.dados?.nome ?? "—"}</TD>
                      <TD direita>{l.dados ? kz(l.dados.custo) : "—"}</TD>
                      <TD direita>{l.dados ? kz(l.dados.preco) : "—"}</TD>
                      <TD className="text-xs text-red-700">{l.erros.join(" ")}</TD>
                    </TR>
                  ))}
                </TCorpo>
              </Tabela>
            </div>
            {analise.length > 100 && <p className="text-xs text-slate-500">A mostrar as primeiras 100 linhas; todas as linhas válidas serão importadas.</p>}
          </>
        )}
      </div>
    </Modal>
  );
}
