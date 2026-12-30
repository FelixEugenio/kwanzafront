// Formatação para o contexto angolano: Kz, datas DD/MM/AAAA, separador de milhares por espaço.

const NBSP = " ";

function agruparMilhares(inteiro: string): string {
  return inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
}

export function numero(valor: number, casas = 0): string {
  const sinal = valor < 0 ? "-" : "";
  const abs = Math.abs(valor);
  const fixo = abs.toFixed(casas);
  const [inteiro, decimal] = fixo.split(".");
  return sinal + agruparMilhares(inteiro) + (decimal ? "," + decimal : "");
}

/** 25 000,00 Kz */
export function kz(valor: number, casas = 2): string {
  return `${numero(valor, casas)}${NBSP}Kz`;
}

/** Valor compacto para gráficos: 1,2 M / 350 mil */
export function kzCompacto(valor: number): string {
  const abs = Math.abs(valor);
  if (abs >= 1_000_000) return `${numero(valor / 1_000_000, 1)} M`;
  if (abs >= 1_000) return `${numero(valor / 1_000, 0)} mil`;
  return numero(valor, 0);
}

const dois = (n: number) => String(n).padStart(2, "0");

/** DD/MM/AAAA a partir de ISO (data ou data-hora). */
export function dataCurta(iso: string): string {
  if (!iso) return "";
  const d = parseData(iso);
  return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function hora(iso: string): string {
  const d = parseData(iso);
  return `${dois(d.getHours())}:${dois(d.getMinutes())}`;
}

export function dataHora(iso: string): string {
  return `${dataCurta(iso)} ${hora(iso)}`;
}

/** Interpreta AAAA-MM-DD como data local (evita deslocação de fuso). */
export function parseData(iso: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [a, m, d] = iso.split("-").map(Number);
    return new Date(a, m - 1, d);
  }
  return new Date(iso);
}

/** AAAA-MM-DD em hora local. */
export function chaveDia(d: Date | string): string {
  const dt = typeof d === "string" ? parseData(d) : d;
  return `${dt.getFullYear()}-${dois(dt.getMonth() + 1)}-${dois(dt.getDate())}`;
}

export function hojeChave(): string {
  return chaveDia(new Date());
}

export function adicionarDias(base: Date, dias: number): Date {
  const d = new Date(base);
  d.setDate(d.getDate() + dias);
  return d;
}

export function inicioSemana(base: Date): Date {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  const dia = d.getDay(); // 0 = domingo
  const diff = dia === 0 ? 6 : dia - 1; // semana começa à segunda-feira
  d.setDate(d.getDate() - diff);
  return d;
}

export const DIAS_SEMANA_CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function diaSemanaCurto(iso: string): string {
  return DIAS_SEMANA_CURTOS[parseData(iso).getDay()];
}

export function arredondar(valor: number): number {
  return Math.round(valor * 100) / 100;
}

export function iniciais(nome: string): string {
  return nome
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}
