/** Lê um número de um campo de formulário (aceita vírgula decimal). Devolve NaN se vazio ou inválido. */
export function lerCampoNumero(s: string): number {
  const t = s.trim().replace(/\s/g, "").replace(",", ".");
  if (t === "") return NaN;
  return Number(t);
}
