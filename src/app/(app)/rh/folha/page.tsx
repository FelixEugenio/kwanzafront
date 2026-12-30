"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus, Wallet } from "lucide-react";
import { Aviso, Botao, CabecalhoPagina, Campo, Cartao, Entrada, EstadoVazio, Modal, Seleccao, Tabela, TCabecalho, TCorpo, TD, TH, TR } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { ErroCarga, EstadoDistintivo, kzTxt } from "@/components/rh/comuns";
import { MESES, nomeMes, useApi } from "@/lib/useApi";
import { mensagemErro } from "@/services/api/http";
import { rh } from "@/services/api/rh";
import { useRouter } from "next/navigation";

export default function PaginaFolhas() {
  const router = useRouter();
  const toast = useToast();
  const { dados, erro, recarregar } = useApi(() => rh.folhas(), []);
  const [nova, setNova] = useState(false);
  const hoje = new Date();
  const [mes, setMes] = useState(hoje.getMonth() + 1);
  const [ano, setAno] = useState(hoje.getFullYear());
  const [erroForm, setErroForm] = useState("");
  const [aCriar, setACriar] = useState(false);

  async function criar() {
    setACriar(true);
    setErroForm("");
    try {
      const f = await rh.criarFolha({ ano, mes });
      toast.sucesso("Folha criada em rascunho. Reveja os recibos antes de fechar.");
      router.push(`/rh/folha/${f.id}`);
    } catch (e) {
      setErroForm(mensagemErro(e));
    } finally {
      setACriar(false);
    }
  }

  return (
    <>
      <CabecalhoPagina
        titulo="Folha salarial"
        descricao="Processamento mensal: calcula INSS, IRT, subsídios, faltas e horas extra de cada funcionário."
        acoes={<Botao onClick={() => setNova(true)}><Plus className="h-4 w-4" /> Processar mês</Botao>}
      />
      {erro && <ErroCarga erro={erro} aoTentar={recarregar} />}
      <Cartao>
        {!dados || dados.itens.length === 0 ? (
          <EstadoVazio icone={<Wallet className="h-6 w-6" />} titulo="Ainda não há folhas" descricao="Registe os funcionários e processe o primeiro mês." />
        ) : (
          <Tabela>
            <TCabecalho><tr><TH>Mês</TH><TH>Estado</TH><TH direita>Funcionários</TH><TH direita>Bruto</TH><TH direita>INSS + IRT</TH><TH direita>Líquido</TH><TH direita>Custo da empresa</TH><TH direita> </TH></tr></TCabecalho>
            <TCorpo>
              {dados.itens.map((f) => (
                <TR key={f.id} aoClicar={() => router.push(`/rh/folha/${f.id}`)}>
                  <TD className="font-medium">{nomeMes(f.mes)} {f.ano}</TD>
                  <TD><EstadoDistintivo estado={f.estado} /></TD>
                  <TD direita>{f.funcionarios}</TD>
                  <TD direita>{kzTxt(f.totalBruto)}</TD>
                  <TD direita>{kzTxt(Number(f.totalInssTrabalhador) + Number(f.totalIrt))}</TD>
                  <TD direita>{kzTxt(f.totalLiquido)}</TD>
                  <TD direita>{kzTxt(f.custoTotalEmpresa)}</TD>
                  <TD direita><Link href={`/rh/folha/${f.id}`} className="text-brand-700 underline">Abrir</Link></TD>
                </TR>
              ))}
            </TCorpo>
          </Tabela>
        )}
      </Cartao>
      {nova && (
        <Modal aberto aoFechar={() => setNova(false)} titulo="Processar folha" largura="sm"
          rodape={<><Botao variante="secundario" onClick={() => setNova(false)}>Cancelar</Botao><Botao aCarregar={aCriar} onClick={() => void criar()}>Criar rascunho</Botao></>}>
          <div className="space-y-3">
            {erroForm && <Aviso tom="vermelho">{erroForm}</Aviso>}
            <div className="grid grid-cols-2 gap-3">
              <Campo rotulo="Mês" obrigatorio>{(p) => <Seleccao {...p} value={mes} onChange={(e) => setMes(Number(e.target.value))}>{MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</Seleccao>}</Campo>
              <Campo rotulo="Ano" obrigatorio>{(p) => <Entrada {...p} type="number" value={ano} onChange={(e) => setAno(Number(e.target.value))} />}</Campo>
            </div>
            <p className="text-xs text-slate-500">Antes de processar, lance as faltas, horas extra e prémios/descontos do mês. A folha fica em rascunho e pode ser recalculada até ser fechada.</p>
          </div>
        </Modal>
      )}
    </>
  );
}
