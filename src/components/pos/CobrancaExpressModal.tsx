"use client";

// Modal de cobrança Multicaixa Express (QR ou referência).
// Em modo "simulado" nada é pago a sério: o código é fictício e a confirmação é simulada manualmente.

import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { CheckCircle2, Clock, Loader2 } from "lucide-react";
import { Aviso, Botao, Modal } from "@/components/ui";
import { dataHora, kz } from "@/lib/format";
import type { Pagamento } from "@/lib/types";
import {
  formatarReferenciaExpress,
  gatewaySimulado,
  IntegracaoNaoConfigurada,
  obterGateway,
  type CanalExpress,
  type Cobranca,
  type EstadoCobranca,
} from "@/services/multicaixa";
import { useStore } from "@/store/StoreProvider";

type Fase = "a-criar" | "ativa" | "desativado" | "nao-configurado" | "erro";

interface Props {
  aberto: boolean;
  canal: CanalExpress;
  valor: number;
  descricao: string;
  aoConfirmar: (p: Pagamento) => void;
  aoFechar: () => void;
}

export function CobrancaExpressModal({ aberto, canal, valor, descricao, aoConfirmar, aoFechar }: Props) {
  const { db } = useStore();
  const modo = db.config.multicaixaModo;
  const entidade = db.config.multicaixaEntidade;
  const [fase, setFase] = useState<Fase>("a-criar");
  const [cobranca, setCobranca] = useState<Cobranca | null>(null);
  const [estado, setEstado] = useState<EstadoCobranca>("pendente");
  const [mensagem, setMensagem] = useState("");
  const [tentativa, setTentativa] = useState(0);
  const [aSimular, setASimular] = useState(false);
  const confirmado = useRef(false);
  const aoConfirmarRef = useRef(aoConfirmar);
  aoConfirmarRef.current = aoConfirmar;

  useEffect(() => {
    if (!aberto) return;
    setCobranca(null);
    setEstado("pendente");
    setMensagem("");
    setASimular(false);
    confirmado.current = false;
    const gw = obterGateway(modo);
    if (!gw) {
      setFase("desativado");
      return;
    }
    setFase("a-criar");
    let ativo = true;
    let criada: Cobranca | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;

    gw.criarCobranca({ canal, valor, descricao, entidade })
      .then((c) => {
        if (!ativo) {
          void gw.cancelarCobranca(c.id);
          return;
        }
        criada = c;
        setCobranca(c);
        setFase("ativa");
        timer = setInterval(async () => {
          try {
            const e = await gw.consultarEstado(c.id);
            if (!ativo) return;
            setEstado(e);
            if (e !== "pendente" && timer) clearInterval(timer);
            if (e === "paga" && !confirmado.current) {
              confirmado.current = true;
              aoConfirmarRef.current({
                metodo: canal === "qr" ? "Multicaixa Express (QR)" : "Multicaixa Express (Referência)",
                valor: c.valor,
                cobrancaId: c.id,
                entidade: c.entidade,
                referencia: c.referencia,
                origemGateway: c.origem,
              });
            }
          } catch {
            /* falha pontual de consulta: tenta de novo no próximo ciclo */
          }
        }, 2000);
      })
      .catch((err: unknown) => {
        if (!ativo) return;
        if (err instanceof IntegracaoNaoConfigurada) setFase("nao-configurado");
        else {
          setFase("erro");
          setMensagem(err instanceof Error ? err.message : "Não foi possível criar a cobrança.");
        }
      });

    return () => {
      ativo = false;
      if (timer) clearInterval(timer);
      if (criada && !confirmado.current) void gw.cancelarCobranca(criada.id);
    };
  }, [aberto, tentativa, canal, valor, descricao, modo, entidade]);

  const titulo = canal === "qr" ? "Multicaixa Express: pagamento por QR" : "Multicaixa Express: pagamento por referência";
  const terminada = estado === "expirada" || estado === "cancelada";

  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo={titulo}
      descricao={`Montante a cobrar: ${kz(valor)}`}
      largura="md"
      fecharFora={false}
      rodape={
        <>
          <Botao variante="secundario" onClick={aoFechar}>
            {fase === "ativa" && !terminada ? "Cancelar cobrança" : "Fechar"}
          </Botao>
          {fase === "ativa" && terminada && (
            <Botao onClick={() => setTentativa((n) => n + 1)}>Gerar nova cobrança</Botao>
          )}
          {fase === "ativa" && !terminada && cobranca?.origem === "simulado" && (
            <Botao
              variante="aviso"
              aCarregar={aSimular}
              onClick={async () => {
                setASimular(true);
                await gatewaySimulado.simularPagamento(cobranca.id);
              }}
            >
              Simular pagamento recebido
            </Botao>
          )}
        </>
      }
    >
      <div className="space-y-4">
        {modo === "simulado" && (
          <div className="rounded-lg border-2 border-red-500 bg-red-50 px-4 py-3 text-center text-sm font-bold uppercase tracking-wide text-red-800" role="alert">
            Simulação: código fictício, não pode ser pago
          </div>
        )}

        {fase === "a-criar" && (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-600">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> A criar a cobrança…
          </div>
        )}

        {fase === "desativado" && (
          <Aviso tom="azul" titulo="Multicaixa Express desativado">
            O pagamento por Multicaixa Express está desativado. Para o testar, ative o modo de simulação em Configurações.
          </Aviso>
        )}

        {fase === "nao-configurado" && (
          <Aviso tom="amarelo" titulo="Integração ainda não configurada">
            A integração real com o Multicaixa Express ainda não está configurada nesta versão. Para demonstração, use o modo de simulação em Configurações.
          </Aviso>
        )}

        {fase === "erro" && (
          <Aviso tom="vermelho" titulo="Não foi possível criar a cobrança">
            {mensagem}
          </Aviso>
        )}

        {fase === "ativa" && cobranca && (
          <>
            {canal === "qr" ? (
              <div className="flex flex-col items-center gap-2">
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <QRCodeSVG value={cobranca.qrPayload} size={200} level="M" includeMargin />
                </div>
                <p className="text-xs text-slate-500">Leia o código com a aplicação Multicaixa Express (apenas em integração real).</p>
              </div>
            ) : (
              <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                <div>
                  <dt className="text-xs text-slate-500">Entidade</dt>
                  <dd className="text-lg font-bold tabular-nums">{cobranca.entidade}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Referência</dt>
                  <dd className="text-lg font-bold tabular-nums">{formatarReferenciaExpress(cobranca.referencia)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Montante</dt>
                  <dd className="font-semibold tabular-nums">{kz(cobranca.valor)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Válida até</dt>
                  <dd className="font-semibold">{dataHora(cobranca.expiraEm)}</dd>
                </div>
              </dl>
            )}

            <div
              role="status"
              className={
                estado === "paga"
                  ? "flex items-center justify-center gap-2 rounded-lg bg-green-50 px-4 py-3 text-sm font-semibold text-green-800"
                  : terminada
                    ? "flex items-center justify-center gap-2 rounded-lg bg-red-50 px-4 py-3 text-sm font-semibold text-red-800"
                    : "flex items-center justify-center gap-2 rounded-lg bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900"
              }
            >
              {estado === "paga" ? (
                <>
                  <CheckCircle2 className="h-4 w-4" aria-hidden /> Pagamento confirmado
                </>
              ) : estado === "expirada" ? (
                "Cobrança expirada"
              ) : estado === "cancelada" ? (
                "Cobrança cancelada"
              ) : (
                <>
                  <Clock className="h-4 w-4" aria-hidden /> A aguardar pagamento…
                </>
              )}
            </div>
            {cobranca.origem === "simulado" && !terminada && estado !== "paga" && (
              <p className="text-center text-xs text-slate-500">
                Em simulação, use o botão «Simular pagamento recebido» para confirmar. A verificação do estado é feita a cada 2 segundos.
              </p>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
