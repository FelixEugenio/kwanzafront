// Ligação ao backend. NEXT_PUBLIC_API_URL é obrigatória: sem ela a aplicação mostra um aviso de configuração.

const bruto = (process.env.NEXT_PUBLIC_API_URL ?? "").trim().replace(/\/+$/, "");

export const API_URL = bruto;
export const modoApi = bruto.length > 0;
