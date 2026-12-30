"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Pencil, Plus, UserMinus, UserPlus } from "lucide-react";
import { useStore } from "@/store/StoreProvider";
import { AreaTexto, Aviso, Botao, CabecalhoPagina, Campo, CampoPesquisa, Cartao, Distintivo, Entrada, EstadoVazio, Modal, Seleccao, Tabela, TCabecalho, TCorpo, TD, TH, TR } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { ErroCarga, dia, kzTxt } from "@/components/rh/comuns";
import { hojeChave, normalizar } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import { mensagemErro } from "@/services/api/http";
import { rh, type Funcionario, type FuncionarioEntrada } from "@/services/api/rh";

const CONTRATOS = [
  { v: "INDETERMINADO", n: "Por tempo indeterminado" },
  { v: "TERMO_CERTO", n: "A termo certo" },
  { v: "TERMO_INCERTO", n: "A termo incerto" },
];

export default function PaginaFuncionarios() {
  const { pode } = useStore();
  const podeGerir = pode("rh.gerir");
  const verSalarios = pode("rh.salarios");
  const { dados, erro, recarregar } = useApi(async () => (await rh.funcionarios()).itens, []);
  const [busca, setBusca] = useState("");
  const [mostrarInativos, setMostrarInativos] = useState(false);
  const [edicao, setEdicao] = useState<Funcionario | "novo" | null>(null);
  const [cessar, setCessar] = useState<Funcionario | null>(null);
  const toast = useToast();

  const lista = useMemo(() => {
    const t = normalizar(busca.trim());
    return (dados ?? []).filter((f) => (mostrarInativos || f.ativo) && (!t || normalizar(`${f.nome} ${f.codigo} ${f.cargo} ${f.departamento}`).includes(t)));
  }, [dados, busca, mostrarInativos]);

  async function reativar(f: Funcionario) {
    try {
      await rh.reativar(f.id);
      toast.sucesso(`${f.nome} foi reativado.`);
      void recarregar();
    } catch (e) {
      toast.erro(mensagemErro(e));
    }
  }

  return (
    <>
      <CabecalhoPagina
        titulo="Funcionários"
        descricao="Cadastro da equipa: dados pessoais, contrato, salário e subsídios."
        acoes={
          <Botao onClick={() => setEdicao("novo")} disabled={!podeGerir || !verSalarios} title={!verSalarios ? "Criar funcionários exige a permissão rh.salarios (define o salário)." : undefined}>
            <Plus className="h-4 w-4" /> Novo funcionário
          </Botao>
        }
      />
      {erro && <ErroCarga erro={erro} aoTentar={recarregar} />}
      <Cartao>
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <CampoPesquisa valor={busca} aoMudar={setBusca} placeholder="Pesquisar nome, código, cargo…" rotulo="Pesquisar funcionários" className="min-w-64 flex-1" />
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={mostrarInativos} onChange={(e) => setMostrarInativos(e.target.checked)} /> Mostrar cessados
          </label>
        </div>
        {lista.length === 0 ? (
          <EstadoVazio icone={<UserPlus className="h-6 w-6" />} titulo="Sem funcionários" descricao="Registe o primeiro funcionário para poder processar salários." />
        ) : (
          <Tabela>
            <TCabecalho>
              <tr>
                <TH>Código</TH>
                <TH>Nome</TH>
                <TH>Cargo</TH>
                <TH>Admissão</TH>
                {verSalarios && <TH direita>Salário base</TH>}
                <TH>Estado</TH>
                <TH direita>Ações</TH>
              </tr>
            </TCabecalho>
            <TCorpo>
              {lista.map((f) => (
                <TR key={f.id}>
                  <TD>{f.codigo}</TD>
                  <TD className="font-medium">{f.nome}</TD>
                  <TD>{[f.cargo, f.departamento].filter(Boolean).join(" · ") || "—"}</TD>
                  <TD>{dia(f.dataAdmissao)}</TD>
                  {verSalarios && <TD direita>{kzTxt(f.salarioBase)}</TD>}
                  <TD>{f.ativo ? <Distintivo tom="verde">Ativo</Distintivo> : <Distintivo tom="cinza">Cessado {dia(f.dataCessacao)}</Distintivo>}</TD>
                  <TD direita>
                    <div className="flex justify-end gap-1">
                      {podeGerir && (
                        <Botao tamanho="sm" variante="secundario" onClick={() => setEdicao(f)}>
                          <Pencil className="h-4 w-4" /> Editar
                        </Botao>
                      )}
                      {podeGerir && f.ativo && (
                        <Botao tamanho="sm" variante="secundario" onClick={() => setCessar(f)}>
                          <UserMinus className="h-4 w-4" /> Cessar
                        </Botao>
                      )}
                      {podeGerir && !f.ativo && (
                        <Botao tamanho="sm" variante="secundario" onClick={() => void reativar(f)}>
                          Reativar
                        </Botao>
                      )}
                    </div>
                  </TD>
                </TR>
              ))}
            </TCorpo>
          </Tabela>
        )}
      </Cartao>
      {edicao && (
        <FormFuncionario
          funcionario={edicao === "novo" ? null : edicao}
          aoFechar={() => setEdicao(null)}
          aoGuardar={() => {
            setEdicao(null);
            void recarregar();
          }}
        />
      )}
      {cessar && (
        <CessarModal
          funcionario={cessar}
          aoFechar={() => setCessar(null)}
          aoConcluir={() => {
            setCessar(null);
            void recarregar();
          }}
        />
      )}
    </>
  );
}

function FormFuncionario({ funcionario, aoFechar, aoGuardar }: { funcionario: Funcionario | null; aoFechar: () => void; aoGuardar: () => void }) {
  const { pode } = useStore();
  const toast = useToast();
  const verSalarios = pode("rh.salarios");
  const [f, setF] = useState({
    codigo: funcionario?.codigo ?? "", nome: funcionario?.nome ?? "", bi: funcionario?.bi ?? "", nif: funcionario?.nif ?? "", numeroInss: funcionario?.numeroInss ?? "",
    dataNascimento: funcionario?.dataNascimento ?? "", genero: funcionario?.genero ?? "", telefone: funcionario?.telefone ?? "", email: funcionario?.email ?? "", morada: funcionario?.morada ?? "",
    cargo: funcionario?.cargo ?? "", departamento: funcionario?.departamento ?? "", tipoContrato: funcionario?.tipoContrato ?? "INDETERMINADO",
    dataAdmissao: funcionario?.dataAdmissao ?? hojeChave(), dataFimContrato: funcionario?.dataFimContrato ?? "", banco: funcionario?.banco ?? "", iban: funcionario?.iban ?? "",
    diasFeriasExtra: String(funcionario?.diasFeriasExtra ?? 0),
    salarioBase: funcionario?.salarioBase ?? "", subsidioAlimentacao: funcionario?.subsidioAlimentacao ?? "0", subsidioTransporte: funcionario?.subsidioTransporte ?? "0", outrosSubsidios: funcionario?.outrosSubsidios ?? "0",
  });
  const [erro, setErro] = useState("");
  const [aGuardar, setAGuardar] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const dinheiro = (v: string) => v.trim().replace(",", ".");

  async function submeter(ev: FormEvent) {
    ev.preventDefault();
    setErro("");
    if (!f.nome.trim() || !f.codigo.trim()) return setErro("Indique o código e o nome.");
    if (verSalarios && !/^\d+(\.\d{1,2})?$/.test(dinheiro(f.salarioBase))) return setErro("Indique um salário base válido (ex.: 250000 ou 250000.50).");
    const corpo: Partial<FuncionarioEntrada> = {
      codigo: f.codigo.trim(), nome: f.nome.trim(), bi: f.bi, nif: f.nif, numeroInss: f.numeroInss, dataNascimento: f.dataNascimento || null, genero: f.genero, telefone: f.telefone, email: f.email, morada: f.morada,
      cargo: f.cargo, departamento: f.departamento, tipoContrato: f.tipoContrato, dataAdmissao: f.dataAdmissao, dataFimContrato: f.dataFimContrato || null,
      diasFeriasExtra: Number(f.diasFeriasExtra) || 0,
      ...(verSalarios ? { banco: f.banco, iban: f.iban, salarioBase: dinheiro(f.salarioBase), subsidioAlimentacao: dinheiro(f.subsidioAlimentacao) || "0", subsidioTransporte: dinheiro(f.subsidioTransporte) || "0", outrosSubsidios: dinheiro(f.outrosSubsidios) || "0" } : {}),
    };
    setAGuardar(true);
    try {
      if (funcionario) await rh.atualizarFuncionario(funcionario.id, corpo);
      else await rh.criarFuncionario(corpo as FuncionarioEntrada);
      toast.sucesso(funcionario ? "Funcionário atualizado." : "Funcionário registado.");
      aoGuardar();
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setAGuardar(false);
    }
  }

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={funcionario ? "Editar funcionário" : "Novo funcionário"}
      largura="xl"
      rodape={
        <>
          <Botao variante="secundario" onClick={aoFechar}>Cancelar</Botao>
          <Botao type="submit" form="form-func" aCarregar={aGuardar}>Guardar</Botao>
        </>
      }
    >
      <form id="form-func" onSubmit={submeter} noValidate className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {erro && <div className="sm:col-span-2 lg:col-span-3"><Aviso tom="vermelho">{erro}</Aviso></div>}
        <Campo rotulo="Código (matrícula)" obrigatorio>{(p) => <Entrada {...p} value={f.codigo} onChange={set("codigo")} data-autofocus />}</Campo>
        <Campo rotulo="Nome completo" obrigatorio className="lg:col-span-2">{(p) => <Entrada {...p} value={f.nome} onChange={set("nome")} />}</Campo>
        <Campo rotulo="Nº do BI">{(p) => <Entrada {...p} value={f.bi} onChange={set("bi")} />}</Campo>
        <Campo rotulo="NIF">{(p) => <Entrada {...p} value={f.nif} onChange={set("nif")} />}</Campo>
        <Campo rotulo="Nº de segurança social (INSS)">{(p) => <Entrada {...p} value={f.numeroInss} onChange={set("numeroInss")} />}</Campo>
        <Campo rotulo="Data de nascimento">{(p) => <Entrada {...p} type="date" value={f.dataNascimento} onChange={set("dataNascimento")} />}</Campo>
        <Campo rotulo="Género">
          {(p) => (
            <Seleccao {...p} value={f.genero} onChange={set("genero")}>
              <option value="">Não indicado</option>
              <option value="F">Feminino</option>
              <option value="M">Masculino</option>
            </Seleccao>
          )}
        </Campo>
        <Campo rotulo="Telefone">{(p) => <Entrada {...p} value={f.telefone} onChange={set("telefone")} />}</Campo>
        <Campo rotulo="Email">{(p) => <Entrada {...p} type="email" value={f.email} onChange={set("email")} />}</Campo>
        <Campo rotulo="Morada" className="lg:col-span-2">{(p) => <Entrada {...p} value={f.morada} onChange={set("morada")} />}</Campo>
        <Campo rotulo="Cargo">{(p) => <Entrada {...p} value={f.cargo} onChange={set("cargo")} />}</Campo>
        <Campo rotulo="Departamento">{(p) => <Entrada {...p} value={f.departamento} onChange={set("departamento")} />}</Campo>
        <Campo rotulo="Tipo de contrato">
          {(p) => (
            <Seleccao {...p} value={f.tipoContrato} onChange={set("tipoContrato")}>
              {CONTRATOS.map((c) => <option key={c.v} value={c.v}>{c.n}</option>)}
            </Seleccao>
          )}
        </Campo>
        <Campo rotulo="Data de admissão" obrigatorio>{(p) => <Entrada {...p} type="date" value={f.dataAdmissao} onChange={set("dataAdmissao")} />}</Campo>
        <Campo rotulo="Fim do contrato (se a termo)">{(p) => <Entrada {...p} type="date" value={f.dataFimContrato} onChange={set("dataFimContrato")} />}</Campo>
        <Campo rotulo="Dias de férias adicionais" ajuda="Por antiguidade ou contrato.">{(p) => <Entrada {...p} inputMode="numeric" value={f.diasFeriasExtra} onChange={set("diasFeriasExtra")} />}</Campo>
        {verSalarios ? (
          <>
            <Campo rotulo="Salário base (Kz)" obrigatorio>{(p) => <Entrada {...p} inputMode="decimal" value={f.salarioBase} onChange={set("salarioBase")} />}</Campo>
            <Campo rotulo="Subsídio de alimentação (Kz)">{(p) => <Entrada {...p} inputMode="decimal" value={f.subsidioAlimentacao} onChange={set("subsidioAlimentacao")} />}</Campo>
            <Campo rotulo="Subsídio de transporte (Kz)">{(p) => <Entrada {...p} inputMode="decimal" value={f.subsidioTransporte} onChange={set("subsidioTransporte")} />}</Campo>
            <Campo rotulo="Outros subsídios tributáveis (Kz)">{(p) => <Entrada {...p} inputMode="decimal" value={f.outrosSubsidios} onChange={set("outrosSubsidios")} />}</Campo>
            <Campo rotulo="Banco">{(p) => <Entrada {...p} value={f.banco} onChange={set("banco")} />}</Campo>
            <Campo rotulo="IBAN">{(p) => <Entrada {...p} value={f.iban} onChange={set("iban")} />}</Campo>
          </>
        ) : (
          <div className="sm:col-span-2 lg:col-span-3"><Aviso tom="azul">Os dados salariais só são visíveis e editáveis com a permissão «rh.salarios».</Aviso></div>
        )}
      </form>
    </Modal>
  );
}

function CessarModal({ funcionario, aoFechar, aoConcluir }: { funcionario: Funcionario; aoFechar: () => void; aoConcluir: () => void }) {
  const toast = useToast();
  const [data, setData] = useState(hojeChave());
  const [motivo, setMotivo] = useState("");
  const [erro, setErro] = useState("");
  async function confirmar() {
    if (motivo.trim().length < 2) return setErro("Indique o motivo da cessação.");
    try {
      await rh.cessar(funcionario.id, { data, motivo: motivo.trim() });
      toast.sucesso(`Contrato de ${funcionario.nome} cessado.`);
      aoConcluir();
    } catch (e) {
      setErro(mensagemErro(e));
    }
  }
  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo="Cessar contrato"
      descricao={funcionario.nome}
      largura="sm"
      rodape={
        <>
          <Botao variante="secundario" onClick={aoFechar}>Cancelar</Botao>
          <Botao variante="perigo" onClick={() => void confirmar()}>Cessar contrato</Botao>
        </>
      }
    >
      <div className="space-y-3">
        {erro && <Aviso tom="vermelho">{erro}</Aviso>}
        <Campo rotulo="Data de cessação" obrigatorio>{(p) => <Entrada {...p} type="date" value={data} onChange={(e) => setData(e.target.value)} />}</Campo>
        <Campo rotulo="Motivo" obrigatorio>{(p) => <AreaTexto {...p} value={motivo} onChange={(e) => setMotivo(e.target.value)} />}</Campo>
        <Aviso tom="amarelo">O acerto de contas na cessação (férias e Natal proporcionais, indemnização) ainda não é calculado automaticamente: faça-o à parte.</Aviso>
      </div>
    </Modal>
  );
}
