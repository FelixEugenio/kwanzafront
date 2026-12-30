// Utilitários de CSV (separador ponto e vírgula, comum em Portugal/Angola com Excel).

function escapar(valor: unknown): string {
  const s = valor === null || valor === undefined ? "" : String(valor);
  if (/[";\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function paraCsv(colunas: string[], linhas: (string | number | boolean | null | undefined)[][]): string {
  const cab = colunas.map(escapar).join(";");
  const corpo = linhas.map((l) => l.map(escapar).join(";"));
  return [cab, ...corpo].join("\r\n");
}

export function descarregarCsv(nomeFicheiro: string, csv: string) {
  // BOM para o Excel reconhecer UTF-8
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeFicheiro;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Lê CSV com separador ; ou , (detetado na primeira linha). Suporta campos entre aspas. */
export function lerCsv(texto: string): string[][] {
  const limpo = texto.replace(/^﻿/, "");
  const primeira = limpo.split(/\r?\n/)[0] ?? "";
  const sep = (primeira.match(/;/g)?.length ?? 0) >= (primeira.match(/,/g)?.length ?? 0) ? ";" : ",";
  const linhas: string[][] = [];
  let campo = "";
  let linha: string[] = [];
  let aspas = false;
  for (let i = 0; i < limpo.length; i++) {
    const c = limpo[i];
    if (aspas) {
      if (c === '"' && limpo[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') {
        aspas = false;
      } else {
        campo += c;
      }
    } else if (c === '"') {
      aspas = true;
    } else if (c === sep) {
      linha.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && limpo[i + 1] === "\n") i++;
      linha.push(campo);
      campo = "";
      if (linha.some((x) => x.trim() !== "")) linhas.push(linha);
      linha = [];
    } else {
      campo += c;
    }
  }
  linha.push(campo);
  if (linha.some((x) => x.trim() !== "")) linhas.push(linha);
  return linhas;
}

/** Converte "1 250,50" / "1250.5" em número. Devolve NaN se inválido. */
export function lerNumero(texto: string): number {
  const t = texto.replace(/\s| |Kz/gi, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  if (t === "") return NaN;
  return Number(t);
}
