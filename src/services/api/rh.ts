// Cliente tipado do módulo de Recursos Humanos (/hr). Só existe em modo API.

import { api } from "./http";

export interface Pagina<T> { itens: T[]; total: number; pagina: number; limite: number; paginas: number }
type Q = Record<string, string | number | boolean | undefined | null>;

export interface Funcionario {
  id: string; codigo: string; nome: string; bi: string; nif: string; numeroInss: string; dataNascimento: string | null; genero: string; telefone: string; email: string; morada: string;
  cargo: string; departamento: string; tipoContrato: string; dataAdmissao: string; dataFimContrato: string | null; dataCessacao: string | null; motivoCessacao: string; ativo: boolean;
  lojaId: string | null; utilizadorId: string | null; banco: string; iban: string; diasFeriasExtra: number;
  salarioBase?: string; subsidioAlimentacao?: string; subsidioTransporte?: string; outrosSubsidios?: string;
}
export type FuncionarioEntrada = Partial<Omit<Funcionario, "id" | "dataCessacao" | "motivoCessacao" | "ativo">> & { codigo: string; nome: string; dataAdmissao: string; salarioBase: string };

export interface RefFunc { nome: string; codigo: string }
export interface Ferias { id: string; funcionarioId: string; funcionario?: RefFunc; ano: number; inicio: string; fim: string; diasUteis: number; estado: "PEDIDA" | "APROVADA" | "REJEITADA" | "CANCELADA"; pagaSubsidio: boolean; obs: string; nota: string; avisos?: string[] }
export interface Falta { id: string; funcionarioId: string; funcionario?: RefFunc; inicio: string; fim: string; diasUteis: number; motivo: string; justificada: boolean; paga: boolean; obs: string; documento: string; avisos?: string[] }
export interface Folga { id: string; funcionarioId: string; funcionario?: RefFunc; data: string; tipo: string; obs: string }
export interface HoraExtra { id: string; funcionarioId: string; funcionario?: RefFunc; data: string; horas: number; tipo: string; obs: string }
export interface Ajuste { id: string; funcionarioId: string; funcionario?: RefFunc; ano: number; mes: number; tipo: "PROVENTO" | "DESCONTO"; descricao: string; valor: string; tributavel: boolean }
export interface SaldoFerias { funcionarioId: string; ano: number; direito: number; aprovados: number; pedidos: number; disponivel: number; validado: boolean }
export interface MotivoFalta { codigo: string; descricao: string; justificada: boolean; limiteDias: number | null; remuneradaPorOmissao: boolean }

export interface Folha {
  id: string; ano: number; mes: number; estado: "RASCUNHO" | "FECHADO" | "PAGO"; funcionarios: number; totalBruto: string; totalInssTrabalhador: string; totalInssEmpresa: string; totalIrt: string;
  totalLiquido: string; custoTotalEmpresa: string; parametrosValidados: boolean; fechadaEm: string | null; pagaEm: string | null; criadaEm: string;
}
export interface ReciboResumo { id: string; numero: string | null; funcionarioId: string; funcionario?: RefFunc; ano: number; mes: number; bruto: string; inssTrabalhador: string; inssEmpresa: string; irt: string; totalDescontos: string; liquido: string; custoEmpresa: string }
export interface LinhaRecibo { codigo: string; descricao: string; tipo: "PROVENTO" | "DESCONTO"; valor: string; tributavel: boolean }
export interface ReciboDetalhe extends ReciboResumo {
  detalhe: {
    empresa: { nome: string; nif: string; morada: string };
    funcionario: { codigo: string; nome: string; cargo: string; departamento: string; bi: string; nif: string; numeroInss: string; iban: string; dataAdmissao: string };
    periodo: { ano: number; mes: number }; linhas: LinhaRecibo[]; baseTributavel: string; materiaColetavel: string; escalaoIrt: number; diasFalta: number; avisos: string[]; parametrosValidados: boolean;
  };
}
export interface EscalaoIrt { de: number; parcelaFixa: number; taxa: number }
export interface ParametrosRh {
  parametros: Record<string, unknown> & { irtEscaloes: EscalaoIrt[] };
  predefinidos: Record<string, unknown>;
  validacao: Record<string, { confirmado: boolean; fonte: string }>;
  validadoPorContabilista: boolean; validadoPor: string | null; validadoEm: string | null; parametrosPorValidar: string[]; aviso: string | null;
}
export interface Painel {
  funcionariosAtivos: number; feriasPendentes: number; emFeriasHoje: { funcionarioId: string; nome: string; ate: string }[]; faltasNoMes: number;
  contratosATerminar: { id: string; nome: string; codigo: string; fim: string }[]; folhaDoMes: { id: string; estado: string } | null; parametrosValidados: boolean;
}

const corpo = (corpo: unknown) => ({ corpo });

export const rh = {
  painel: () => api<Painel>("GET", "/hr/dashboard"),
  parametros: () => api<ParametrosRh>("GET", "/hr/settings"),
  guardarParametros: (d: { parametros?: Record<string, unknown>; validado?: boolean; validadoPor?: string }) => api<ParametrosRh>("PUT", "/hr/settings", corpo(d)),
  feriados: (ano: number) => api<{ ano: number; feriados: { data: string; nome: string }[]; nota: string }>("GET", "/hr/holidays", { query: { ano } }),
  motivosFalta: () => api<{ motivos: MotivoFalta[]; nota: string }>("GET", "/hr/absence-reasons"),

  funcionarios: (q: Q = {}) => api<Pagina<Funcionario>>("GET", "/hr/employees", { query: { limite: 200, ...q } }),
  criarFuncionario: (d: FuncionarioEntrada) => api<Funcionario>("POST", "/hr/employees", corpo(d)),
  atualizarFuncionario: (id: string, d: Partial<FuncionarioEntrada>) => api<Funcionario>("PATCH", `/hr/employees/${id}`, corpo(d)),
  cessar: (id: string, d: { data: string; motivo: string }) => api<Funcionario>("POST", `/hr/employees/${id}/terminate`, corpo(d)),
  reativar: (id: string) => api<Funcionario>("POST", `/hr/employees/${id}/reactivate`),
  saldoFerias: (id: string, ano: number) => api<SaldoFerias>("GET", `/hr/employees/${id}/leave-balance`, { query: { ano } }),

  ferias: (q: Q = {}) => api<Pagina<Ferias>>("GET", "/hr/leaves", { query: { limite: 100, ...q } }),
  marcarFerias: (d: { funcionarioId: string; inicio: string; fim: string; obs?: string }) => api<Ferias>("POST", "/hr/leaves", corpo(d)),
  decidirFerias: (id: string, acao: "approve" | "reject" | "cancel", nota = "") => api<Ferias>("POST", `/hr/leaves/${id}/${acao}`, corpo({ nota })),

  faltas: (q: Q = {}) => api<Pagina<Falta>>("GET", "/hr/absences", { query: { limite: 100, ...q } }),
  registarFalta: (d: { funcionarioId: string; inicio: string; fim: string; motivo: string; paga?: boolean; obs?: string; documento?: string }) => api<Falta>("POST", "/hr/absences", corpo(d)),
  apagarFalta: (id: string) => api<void>("DELETE", `/hr/absences/${id}`),

  folgas: (q: Q = {}) => api<Pagina<Folga>>("GET", "/hr/days-off", { query: { limite: 100, ...q } }),
  registarFolga: (d: { funcionarioId: string; data: string; tipo?: string; obs?: string }) => api<Folga>("POST", "/hr/days-off", corpo(d)),
  apagarFolga: (id: string) => api<void>("DELETE", `/hr/days-off/${id}`),

  horasExtra: (q: Q = {}) => api<Pagina<HoraExtra>>("GET", "/hr/overtime", { query: { limite: 100, ...q } }),
  registarHoraExtra: (d: { funcionarioId: string; data: string; horas: number; tipo?: string; obs?: string }) => api<HoraExtra>("POST", "/hr/overtime", corpo(d)),
  apagarHoraExtra: (id: string) => api<void>("DELETE", `/hr/overtime/${id}`),

  ajustes: (q: Q = {}) => api<Pagina<Ajuste>>("GET", "/hr/adjustments", { query: { limite: 100, ...q } }),
  registarAjuste: (d: { funcionarioId: string; ano: number; mes: number; tipo: "PROVENTO" | "DESCONTO"; descricao: string; valor: string; tributavel?: boolean }) => api<Ajuste>("POST", "/hr/adjustments", corpo(d)),
  apagarAjuste: (id: string) => api<void>("DELETE", `/hr/adjustments/${id}`),

  folhas: (q: Q = {}) => api<Pagina<Folha>>("GET", "/hr/payroll", { query: { limite: 60, ...q } }),
  criarFolha: (d: { ano: number; mes: number }) => api<Folha>("POST", "/hr/payroll", corpo(d)),
  folha: (id: string) => api<Folha & { recibos: ReciboResumo[]; aviso: string | null }>("GET", `/hr/payroll/${id}`),
  resumoFolha: (id: string) => api<{ periodo: string; inssTrabalhador: string; inssEmpresa: string; totalInss: string; irt: string; totalBruto: string; totalLiquido: string; custoEmpresa: string; nota: string }>("GET", `/hr/payroll/${id}/summary`),
  acaoFolha: (id: string, acao: "recalculate" | "close" | "pay") => api<Folha>("POST", `/hr/payroll/${id}/${acao}`),
  apagarFolha: (id: string) => api<void>("DELETE", `/hr/payroll/${id}`),
  recibos: (q: Q = {}) => api<Pagina<ReciboResumo>>("GET", "/hr/payslips", { query: { limite: 100, ...q } }),
  recibo: (id: string) => api<ReciboDetalhe>("GET", `/hr/payslips/${id}`),
};
