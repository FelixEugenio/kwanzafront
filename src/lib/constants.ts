import type { MetodoPagamento } from "./types";

export const METODOS_PAGAMENTO: MetodoPagamento[] = [
  "Dinheiro",
  "Transferência bancária",
  "Multicaixa",
  "Multicaixa Express (QR)",
  "Multicaixa Express (Referência)",
];

export const METODOS_EXPRESS: MetodoPagamento[] = ["Multicaixa Express (QR)", "Multicaixa Express (Referência)"];

export const ehExpress = (m: MetodoPagamento) => METODOS_EXPRESS.includes(m);

export const CATEGORIAS_DESPESA = [
  "Água",
  "Energia elétrica",
  "Renda",
  "Transporte",
  "Salários",
  "Internet e comunicações",
  "Manutenção",
  "Outras despesas",
];

export const UNIDADES = ["un", "pacote", "saco", "garrafa", "garrafão", "lata", "frasco", "kg", "caixa"];
