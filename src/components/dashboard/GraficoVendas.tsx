"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { kz, kzCompacto } from "@/lib/format";

export interface PontoVendas {
  rotulo: string;
  total: number;
  n: number;
}

export function GraficoVendas({ dados }: { dados: PontoVendas[] }) {
  return (
    <div className="h-64 w-full" role="img" aria-label="Gráfico de barras com as vendas por dia, em kwanzas">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={dados} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey="rotulo" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
          <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} width={56} tickFormatter={(v: number) => kzCompacto(v)} />
          <Tooltip
            cursor={{ fill: "rgba(22,130,72,0.08)" }}
            formatter={(valor: unknown, _nome: unknown, item: { payload?: PontoVendas }) => [
              `${kz(Number(valor))}${item?.payload ? ` (${item.payload.n} venda${item.payload.n === 1 ? "" : "s"})` : ""}`,
              "Vendas",
            ]}
          />
          <Bar dataKey="total" fill="#168248" radius={[4, 4, 0, 0]} maxBarSize={44} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
