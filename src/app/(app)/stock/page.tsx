"use client";

import { useState } from "react";
import { CabecalhoPagina, Aviso, Separadores } from "@/components/ui";
import { useStore } from "@/store/StoreProvider";
import { VisaoGeral } from "@/components/stock/VisaoGeral";
import { FormMovimento } from "@/components/stock/FormMovimento";
import { Transferencia } from "@/components/stock/Transferencia";
import { Inventario } from "@/components/stock/Inventario";
import { Historico } from "@/components/stock/Historico";

type Aba = "visao" | "entrada" | "saida" | "ajuste" | "perdas" | "transferencia" | "inventario" | "historico";

const ABAS: { id: Aba; nome: string }[] = [
  { id: "visao", nome: "Visão geral" },
  { id: "entrada", nome: "Entrada" },
  { id: "saida", nome: "Saída" },
  { id: "ajuste", nome: "Ajuste" },
  { id: "perdas", nome: "Perdas e danificados" },
  { id: "transferencia", nome: "Transferência" },
  { id: "inventario", nome: "Inventário físico" },
  { id: "historico", nome: "Histórico" },
];

export default function StockPage() {
  const { db } = useStore();
  const [aba, setAba] = useState<Aba>("visao");

  return (
    <>
      <CabecalhoPagina titulo="Stock e Armazém" descricao="Controle entradas, saídas, ajustes, transferências e inventário. O stock é atualizado automaticamente nas vendas e compras." />
      <div className="mb-4">
        <Separadores itens={ABAS} ativo={aba} aoMudar={setAba} />
      </div>
      <div className="mb-4">
        <Aviso tom={db.config.stockNegativo ? "amarelo" : "azul"}>
          {db.config.stockNegativo
            ? "O stock negativo na loja está permitido nas configurações."
            : "O stock negativo está bloqueado: não é possível registar saídas superiores ao stock disponível."}
        </Aviso>
      </div>
      {aba === "visao" && <VisaoGeral />}
      {aba === "entrada" && <FormMovimento tipo="entrada" />}
      {aba === "saida" && <FormMovimento tipo="saida" />}
      {aba === "ajuste" && <FormMovimento tipo="ajuste" />}
      {aba === "perdas" && <FormMovimento tipo="perda" />}
      {aba === "transferencia" && <Transferencia />}
      {aba === "inventario" && <Inventario />}
      {aba === "historico" && <Historico />}
    </>
  );
}
