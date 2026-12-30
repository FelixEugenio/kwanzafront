"use client";

import { Paginacao, Tabela, TCabecalho, TCorpo, TD, TH, TR, usePaginacao } from "@/components/ui";
import { dataCurta, dataHora, kz, numero } from "@/lib/format";
import type { Coluna, TipoColuna, Valor } from "./construtores";

export function formatarCelula(v: Valor, tipo: TipoColuna): string {
  if (v === null || v === "") return "—";
  switch (tipo) {
    case "kz":
      return kz(Number(v));
    case "numero":
      return numero(Number(v), Number.isInteger(Number(v)) ? 0 : 2);
    case "pct":
      return `${numero(Number(v), 1)} %`;
    case "data":
      return dataCurta(String(v));
    case "datahora":
      return dataHora(String(v));
    default:
      return String(v);
  }
}

/** Valor para CSV: números com vírgula decimal (Excel em português) e datas DD/MM/AAAA. */
export function valorCsv(v: Valor, tipo: TipoColuna): string {
  if (v === null) return "";
  switch (tipo) {
    case "kz":
    case "numero":
    case "pct":
      return String(v).replace(".", ",");
    case "data":
      return dataCurta(String(v));
    case "datahora":
      return dataHora(String(v));
    default:
      return String(v);
  }
}

const alinhaDireita = (t: TipoColuna) => t === "kz" || t === "numero" || t === "pct";

export function TabelaRelatorio({ colunas, linhas, totais }: { colunas: Coluna[]; linhas: Valor[][]; totais?: Valor[] }) {
  const pag = usePaginacao(linhas, 15);
  return (
    <>
      <Tabela>
        <TCabecalho>
          <tr>
            {colunas.map((c) => (
              <TH key={c.nome} direita={alinhaDireita(c.tipo)}>
                {c.nome}
              </TH>
            ))}
          </tr>
        </TCabecalho>
        <TCorpo>
          {pag.visiveis.map((l, i) => (
            <TR key={`${pag.pagina}-${i}`}>
              {l.map((v, k) => (
                <TD key={k} direita={alinhaDireita(colunas[k].tipo)} className={colunas[k].tipo === "texto" || colunas[k].tipo === "datahora" ? "whitespace-nowrap" : undefined}>
                  {formatarCelula(v, colunas[k].tipo)}
                </TD>
              ))}
            </TR>
          ))}
        </TCorpo>
        {totais && (
          <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-semibold">
            <tr>
              {totais.map((v, k) => (
                <TD key={k} direita={alinhaDireita(colunas[k].tipo)} className="font-semibold">
                  {v === null ? "" : formatarCelula(v, colunas[k].tipo)}
                </TD>
              ))}
            </tr>
          </tfoot>
        )}
      </Tabela>
      <Paginacao pagina={pag.pagina} total={pag.total} setPagina={pag.setPagina} quantidade={pag.quantidade} porPagina={pag.porPagina} />
    </>
  );
}
