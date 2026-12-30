import {
  BarChart3,
  Boxes,
  Building2,
  CircleDollarSign,
  FileText,
  LayoutDashboard,
  Package,
  Receipt,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Tags,
  Users,
  UserCog,
  Briefcase,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { Permissao } from "@/lib/types";

export interface ItemMenu {
  href: string;
  nome: string;
  icone: LucideIcon;
  /** Permissão necessária para ver a página (opcional). */
  permissao?: Permissao;
  /** Em modo API: módulo ainda não ligado ao servidor (dados só locais). */
  local?: boolean;
}

export const MENU: ItemMenu[] = [
  { href: "/", nome: "Dashboard", icone: LayoutDashboard },
  { href: "/pos", nome: "Ponto de Venda (POS)", icone: ShoppingCart },
  { href: "/faturacao", nome: "Faturação", icone: FileText },
  { href: "/produtos", nome: "Produtos", icone: Package },
  { href: "/categorias", nome: "Categorias", icone: Tags },
  { href: "/stock", nome: "Stock e Armazém", icone: Boxes },
  { href: "/clientes", nome: "Clientes", icone: Users },
  { href: "/fornecedores", nome: "Fornecedores", icone: Building2 },
  { href: "/compras", nome: "Compras", icone: ShoppingBag },
  { href: "/despesas", nome: "Despesas", icone: Receipt },
  { href: "/caixa", nome: "Caixa e Movimentos", icone: Wallet },
  { href: "/rh", nome: "Recursos Humanos", icone: Briefcase, permissao: "rh.ver" },
  { href: "/relatorios", nome: "Relatórios", icone: BarChart3, permissao: "relatorios.ver", local: true },
  { href: "/utilizadores", nome: "Utilizadores e Permissões", icone: UserCog, permissao: "utilizadores.gerir" },
  { href: "/configuracoes", nome: "Configurações", icone: Settings, permissao: "configuracoes.aceder" },
];

export const IconeMarca = CircleDollarSign;
