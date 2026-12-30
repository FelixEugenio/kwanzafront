"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Download, Save, Upload } from "lucide-react";
import { useStore } from "@/store/StoreProvider";
import {
  Aviso,
  Botao,
  Campo,
  CabecalhoPagina,
  Cartao,
  CartaoCabecalho,
  Entrada,
  AreaTexto,
  Interruptor,
  Separadores,
  Seleccao,
  Tabela,
  TCabecalho,
  TCorpo,
  TD,
  TH,
  TR,
} from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import type { Config } from "@/lib/types";
import { chaveDia } from "@/lib/format";

type Aba = "empresa" | "documentos" | "regional" | "impostos" | "stock" | "multicaixa" | "interface" | "dados";

const ABAS: { id: Aba; nome: string }[] = [
  { id: "empresa", nome: "Empresa" },
  { id: "documentos", nome: "Documentos e impressão" },
  { id: "regional", nome: "Regional" },
  { id: "impostos", nome: "Impostos" },
  { id: "stock", nome: "Stock e segurança" },
  { id: "multicaixa", nome: "Multicaixa Express" },
  { id: "interface", nome: "Interface" },
  { id: "dados", nome: "Dados" },
];

const LIMITE_LOGO = 300 * 1024;

function Linha({ rotulo, descricao, children }: { rotulo: string; descricao?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div>
        <p className="text-sm font-medium text-slate-900">{rotulo}</p>
        {descricao && <p className="text-xs text-slate-500">{descricao}</p>}
      </div>
      {children}
    </div>
  );
}

export default function PaginaConfiguracoes() {
  const { db, guardarConfig } = useStore();
  const toast = useToast();
  const [aba, setAba] = useState<Aba>("empresa");
  const [c, setC] = useState<Config>(db.config);
  const alterado = JSON.stringify(c) !== JSON.stringify(db.config);

  useEffect(() => {
    setC(db.config);
  }, [db.config]);

  const def = <K extends keyof Config>(k: K, v: Config[K]) => setC((x) => ({ ...x, [k]: v }));
  const texto = (k: keyof Config) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    def(k, e.target.value as never);

  const guardar = async () => {
    if (!c.nomeComercial.trim()) return toast.erro("Indique o nome comercial.");
    if (c.pinGerente && !/^\d{4,8}$/.test(c.pinGerente)) return toast.erro("O PIN do gerente deve ter entre 4 e 8 dígitos.");
    if (c.multicaixaEntidade && !/^\d{5}$/.test(c.multicaixaEntidade)) return toast.erro("A entidade Multicaixa deve ter 5 dígitos.");
    const r = await guardarConfig(c);
    if (r && !r.ok) return toast.erro(r.erro);
    toast.sucesso("Configurações guardadas.");
  };

  const carregarLogo = (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) return toast.erro("Selecione um ficheiro de imagem.");
    if (f.size > LIMITE_LOGO) return toast.erro("O logótipo deve ter no máximo 300 KB.");
    const leitor = new FileReader();
    leitor.onload = () => def("logotipo", String(leitor.result));
    leitor.readAsDataURL(f);
  };

  const exportar = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kwanzamarket-copia-${chaveDia(new Date())}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.sucesso("Cópia dos dados descarregada.");
  };

  return (
    <div>
      <CabecalhoPagina
        titulo="Configurações"
        descricao="Dados do estabelecimento, documentos, impostos, pagamentos e interface."
        acoes={
          <Botao onClick={guardar} disabled={!alterado}>
            <Save className="h-4 w-4" /> Guardar alterações
          </Botao>
        }
      />
      <div className="mb-4">
        <Separadores itens={ABAS} ativo={aba} aoMudar={setAba} />
      </div>

      {aba === "empresa" && (
        <Cartao>
          <CartaoCabecalho titulo="Dados do estabelecimento" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Campo rotulo="Nome comercial" obrigatorio>
              {(p) => <Entrada {...p} value={c.nomeComercial} onChange={texto("nomeComercial")} />}
            </Campo>
            <Campo rotulo="Razão social">{(p) => <Entrada {...p} value={c.razaoSocial} onChange={texto("razaoSocial")} />}</Campo>
            <Campo rotulo="NIF">{(p) => <Entrada {...p} value={c.nif} onChange={texto("nif")} />}</Campo>
            <Campo rotulo="Telefone">{(p) => <Entrada {...p} value={c.telefone} onChange={texto("telefone")} />}</Campo>
            <Campo rotulo="Endereço" className="sm:col-span-2">
              {(p) => <Entrada {...p} value={c.endereco} onChange={texto("endereco")} />}
            </Campo>
            <Campo rotulo="Município">{(p) => <Entrada {...p} value={c.municipio} onChange={texto("municipio")} />}</Campo>
            <Campo rotulo="Província">{(p) => <Entrada {...p} value={c.provincia} onChange={texto("provincia")} />}</Campo>
            <Campo rotulo="E-mail">{(p) => <Entrada {...p} type="email" value={c.email} onChange={texto("email")} />}</Campo>
            <div>
              <p className="mb-1 text-xs font-medium text-slate-700">Logótipo (máx. 300 KB)</p>
              <div className="flex items-center gap-3">
                {c.logotipo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.logotipo} alt="Pré-visualização do logótipo" className="h-14 w-14 rounded-lg border border-slate-200 object-contain p-1" />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-dashed border-slate-300 text-xs text-slate-400">Sem logo</div>
                )}
                <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 hover:bg-slate-50">
                  <Upload className="h-4 w-4" /> Escolher imagem
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => carregarLogo(e.target.files?.[0])} />
                </label>
                {c.logotipo && (
                  <Botao variante="fantasma" tamanho="sm" onClick={() => def("logotipo", "")}>
                    Remover
                  </Botao>
                )}
              </div>
            </div>
          </div>
        </Cartao>
      )}

      {aba === "documentos" && (
        <Cartao>
          <CartaoCabecalho titulo="Documentos de venda e impressão" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Campo rotulo="Rodapé dos documentos" className="sm:col-span-2" ajuda="A legenda «sem validade fiscal» é sempre apresentada.">
              {(p) => <AreaTexto {...p} value={c.rodapeDocumento} onChange={texto("rodapeDocumento")} />}
            </Campo>
            <Campo rotulo="Formato de impressão predefinido">
              {(p) => (
                <Seleccao {...p} value={c.formatoImpressao} onChange={texto("formatoImpressao")}>
                  <option value="termico">Recibo térmico</option>
                  <option value="A4">A4</option>
                </Seleccao>
              )}
            </Campo>
            <Campo rotulo="Largura do papel térmico">
              {(p) => (
                <Seleccao {...p} value={String(c.larguraTermica)} onChange={(e) => def("larguraTermica", Number(e.target.value) as 58 | 80)}>
                  <option value="58">58 mm</option>
                  <option value="80">80 mm</option>
                </Seleccao>
              )}
            </Campo>
            <div className="sm:col-span-2 divide-y divide-slate-100">
              <Linha rotulo="Mostrar NIF da empresa nos documentos">
                <Interruptor ligado={c.mostrarNifDocumento} aoMudar={(v) => def("mostrarNifDocumento", v)} rotulo="Mostrar NIF nos documentos" />
              </Linha>
              <Linha rotulo="Mostrar logótipo nos documentos">
                <Interruptor ligado={c.mostrarLogotipoDocumento} aoMudar={(v) => def("mostrarLogotipoDocumento", v)} rotulo="Mostrar logótipo nos documentos" />
              </Linha>
            </div>
          </div>
        </Cartao>
      )}

      {aba === "regional" && (
        <Cartao>
          <CartaoCabecalho titulo="Definições regionais" descricao="Fixas nesta versão, adaptadas a Angola." />
          <div className="grid gap-4 p-5 sm:grid-cols-3">
            <Campo rotulo="Moeda">{(p) => <Entrada {...p} value="Kwanza angolano — AOA (Kz)" disabled readOnly />}</Campo>
            <Campo rotulo="Idioma">{(p) => <Entrada {...p} value="Português (Angola)" disabled readOnly />}</Campo>
            <Campo rotulo="Formato de data">{(p) => <Entrada {...p} value="DD/MM/AAAA" disabled readOnly />}</Campo>
          </div>
        </Cartao>
      )}

      {aba === "impostos" && (
        <Cartao>
          <CartaoCabecalho titulo="Impostos e taxas" />
          <div className="p-5 pb-3">
            <Aviso tom="amarelo" titulo="Taxas de imposto">
              As taxas abaixo são apenas exemplos. As taxas e os motivos de isenção devem ser definidos conforme a legislação fiscal aplicável antes de qualquer uso real. Cada produto pode ter a sua própria taxa.
            </Aviso>
          </div>
          <Tabela>
            <TCabecalho>
              <tr>
                <TH>Nome</TH>
                <TH direita>Percentagem</TH>
                <TH>Motivo de isenção</TH>
                <TH direita>Produtos</TH>
              </tr>
            </TCabecalho>
            <TCorpo>
              {db.taxas.map((t) => (
                <TR key={t.id}>
                  <TD className="font-medium">{t.nome}</TD>
                  <TD direita>{t.percentagem}%</TD>
                  <TD>{t.motivoIsencao ?? "—"}</TD>
                  <TD direita>{db.produtos.filter((p) => p.taxaId === t.id).length}</TD>
                </TR>
              ))}
            </TCorpo>
          </Tabela>
        </Cartao>
      )}

      {aba === "stock" && (
        <Cartao>
          <CartaoCabecalho titulo="Stock e segurança" />
          <div className="divide-y divide-slate-100 px-5">
            <Linha rotulo="Permitir stock negativo" descricao="Se desligado (recomendado), não é possível vender mais do que o stock disponível.">
              <Interruptor ligado={c.stockNegativo} aoMudar={(v) => def("stockNegativo", v)} rotulo="Permitir stock negativo" />
            </Linha>
          </div>
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Campo rotulo="PIN do gerente" ajuda="Pedido no POS para autorizar descontos a perfis sem essa permissão (4 a 8 dígitos).">
              {(p) => <Entrada {...p} inputMode="numeric" maxLength={8} value={c.pinGerente} onChange={texto("pinGerente")} />}
            </Campo>
          </div>
        </Cartao>
      )}

      {aba === "multicaixa" && (
        <Cartao>
          <CartaoCabecalho titulo="Pagamentos Multicaixa Express (QR e referência)" />
          <div className="space-y-4 p-5">
            <Aviso tom={c.multicaixaModo === "real" ? "vermelho" : "azul"} titulo="Estado da integração">
              {c.multicaixaModo === "desativado" && "Os métodos Multicaixa Express (QR e Referência) estão desativados no POS."}
              {c.multicaixaModo === "real" &&
                "A integração real ainda NÃO está implementada. Requer contrato e credenciais da EMIS (ou agregador autorizado), um backend seguro e testes de homologação. Neste modo o POS mostrará que a integração não está configurada."}
            </Aviso>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo rotulo="Modo">
                {(p) => (
                  <Seleccao {...p} value={c.multicaixaModo} onChange={texto("multicaixaModo")}>
                    <option value="desativado">Desativado</option>
                    <option value="real">Real (não implementado)</option>
                  </Seleccao>
                )}
              </Campo>
              <Campo rotulo="Entidade (5 dígitos)">
                {(p) => <Entrada {...p} inputMode="numeric" maxLength={5} value={c.multicaixaEntidade} onChange={texto("multicaixaEntidade")} />}
              </Campo>
            </div>
          </div>
        </Cartao>
      )}

      {aba === "interface" && (
        <Cartao>
          <CartaoCabecalho titulo="Personalização da interface" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Campo rotulo="Tema de cor">
              {(p) => (
                <Seleccao {...p} value={c.tema} onChange={texto("tema")}>
                  <option value="floresta">Floresta (verde-escuro)</option>
                  <option value="esmeralda">Esmeralda</option>
                  <option value="petroleo">Petróleo</option>
                </Seleccao>
              )}
            </Campo>
            <Campo rotulo="Densidade das tabelas">
              {(p) => (
                <Seleccao {...p} value={c.densidade} onChange={texto("densidade")}>
                  <option value="confortavel">Confortável</option>
                  <option value="compacta">Compacta</option>
                </Seleccao>
              )}
            </Campo>
          </div>
        </Cartao>
      )}

      {aba === "dados" && (
        <Cartao>
          <CartaoCabecalho titulo="Dados" />
          <div className="divide-y divide-slate-100 px-5">
            <Linha rotulo="Exportar cópia dos dados" descricao="Descarrega um ficheiro JSON com os dados carregados do servidor nesta sessão (listas até 200 registos recentes).">
              <Botao variante="secundario" onClick={exportar}>
                <Download className="h-4 w-4" /> Exportar JSON
              </Botao>
            </Linha>
          </div>
        </Cartao>
      )}

    </div>
  );
}
