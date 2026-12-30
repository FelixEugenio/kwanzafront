"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Printer, X } from "lucide-react";
import { useStore } from "@/store/StoreProvider";
import { Botao, EstadoVazio } from "@/components/ui";
import { DocumentoImpressao, type FormatoImpressao } from "@/components/documentos/DocumentoImpressao";
import { useParametroUrl } from "@/lib/hooks";
import { cn } from "@/lib/cn";

export default function PaginaImpressao() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { db } = useStore();
  const formatoUrl = useParametroUrl("formato");
  const auto = useParametroUrl("auto");
  const inicial: FormatoImpressao =
    formatoUrl === "a4" || formatoUrl === "termico" ? formatoUrl : db.config.formatoImpressao === "A4" ? "a4" : "termico";
  const [formato, setFormato] = useState<FormatoImpressao>(inicial);
  const doc = db.documentos.find((d) => d.id === String(params.id));
  const jaImprimiu = useRef(false);

  useEffect(() => {
    if (auto !== "1" || !doc || jaImprimiu.current) return;
    jaImprimiu.current = true;
    const t = setTimeout(() => window.print(), 450);
    return () => clearTimeout(t);
  }, [auto, doc]);

  const fechar = () => {
    window.close();
    setTimeout(() => {
      if (!window.closed) router.push("/faturacao");
    }, 200);
  };

  if (!doc) {
    return (
      <div className="min-h-screen bg-white">
        <EstadoVazio
          titulo="Documento não encontrado"
          descricao="O documento pedido não existe ou não tem acesso a ele."
          acao={<Botao onClick={() => router.push("/faturacao")}>Ir para a Faturação</Botao>}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-200 print:bg-white">
      <div className="nao-imprimir sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b border-slate-300 bg-white px-4 py-3">
        <Botao onClick={() => window.print()}>
          <Printer className="h-4 w-4" /> Imprimir
        </Botao>
        <div role="group" aria-label="Formato de impressão" className="flex gap-1">
          {(
            [
              { id: "termico", nome: "Recibo térmico" },
              { id: "a4", nome: "A4" },
            ] as { id: FormatoImpressao; nome: string }[]
          ).map((f) => (
            <button
              key={f.id}
              onClick={() => setFormato(f.id)}
              aria-pressed={formato === f.id}
              className={cn(
                "rounded-lg border px-3 py-2 text-sm font-medium",
                formato === f.id ? "border-brand-700 bg-brand-50 text-brand-800" : "border-slate-300 text-slate-700 hover:bg-slate-50",
              )}
            >
              {f.nome}
            </button>
          ))}
        </div>
        <Botao variante="secundario" onClick={fechar} className="ml-auto">
          <X className="h-4 w-4" /> Fechar
        </Botao>
      </div>
      <div className="overflow-x-auto px-2 py-6 print:p-0">
        <div className="mx-auto w-fit shadow-pop print:shadow-none">
          <DocumentoImpressao doc={doc} formato={formato} />
        </div>
      </div>
    </div>
  );
}
