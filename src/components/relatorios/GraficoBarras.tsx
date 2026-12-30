"use client";

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { kz, kzCompacto, numero } from "@/lib/format";

export interface DadosGraficoBarras {
  titulo: string;
  formato: "kz" | "numero";
  horizontal: boolean;
  dados: { nome: string; valor: number; cor?: string }[];
}

export function GraficoBarras({ grafico }: { grafico: DadosGraficoBarras }) {
  const { dados, formato, horizontal } = grafico;
  const fmtEixo = (v: number) => (formato === "kz" ? kzCompacto(v) : numero(v, 0));
  const fmtDica = (v: unknown) => (formato === "kz" ? kz(Number(v)) : numero(Number(v), 0));
  const altura = horizontal ? Math.max(200, dados.length * 36 + 40) : 260;
  return (
    <div className="w-full" style={{ height: altura }} role="img" aria-label={grafico.titulo}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={dados} layout={horizontal ? "vertical" : "horizontal"} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={!horizontal} vertical={horizontal} />
          {horizontal ? (
            <>
              <XAxis type="number" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} tickFormatter={fmtEixo} />
              <YAxis type="category" dataKey="nome" width={140} tick={{ fontSize: 11, fill: "#334155" }} axisLine={false} tickLine={false} />
            </>
          ) : (
            <>
              <XAxis dataKey="nome" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
              <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} width={56} tickFormatter={fmtEixo} />
            </>
          )}
          <Tooltip cursor={{ fill: "rgba(22,130,72,0.08)" }} formatter={(valor: unknown) => [fmtDica(valor), formato === "kz" ? "Valor" : "Quantidade"]} />
          <Bar dataKey="valor" fill="#168248" radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={28}>
            {dados.map((d, i) => (
              <Cell key={`${d.nome}-${i}`} fill={d.cor ?? "#168248"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
