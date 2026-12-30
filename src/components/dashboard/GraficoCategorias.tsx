"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { kz, numero } from "@/lib/format";

export interface FatiaCategoria {
  nome: string;
  cor: string;
  valor: number;
}

export function GraficoCategorias({ dados }: { dados: FatiaCategoria[] }) {
  const total = dados.reduce((s, d) => s + d.valor, 0);
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="h-48 w-48 shrink-0" role="img" aria-label="Gráfico circular com a distribuição das vendas por categoria">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={dados} dataKey="valor" nameKey="nome" innerRadius={48} outerRadius={84} paddingAngle={2} stroke="none">
              {dados.map((d) => (
                <Cell key={d.nome} fill={d.cor} />
              ))}
            </Pie>
            <Tooltip formatter={(valor: unknown, nome: unknown) => [kz(Number(valor)), String(nome)]} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="w-full min-w-0 flex-1 space-y-1.5 text-sm">
        {dados.map((d) => (
          <li key={d.nome} className="flex items-center gap-2">
            <span className="h-3 w-3 shrink-0 rounded-sm" style={{ backgroundColor: d.cor }} aria-hidden />
            <span className="min-w-0 flex-1 truncate text-slate-700">{d.nome}</span>
            <span className="tabular-nums text-slate-500">{total > 0 ? numero((d.valor / total) * 100, 1) : "0"} %</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
