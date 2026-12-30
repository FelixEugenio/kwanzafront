"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { useAuth } from "@/store/AuthProvider";
import { Aviso, Botao, Campo, Entrada } from "@/components/ui";
import { mensagemErro } from "@/services/api/http";
import { IconeMarca } from "@/components/layout/navegacao";

export default function PaginaLogin() {
  const { estado, entrar } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [erro, setErro] = useState("");
  const [aEntrar, setAEntrar] = useState(false);

  useEffect(() => {
    if (estado === "autenticado") router.replace("/");
  }, [estado, router]);

  async function submeter(ev: FormEvent) {
    ev.preventDefault();
    setErro("");
    if (!email.trim() || !password) return setErro("Indique o email e a palavra-passe.");
    setAEntrar(true);
    try {
      await entrar(email.trim(), password);
      router.replace("/");
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setAEntrar(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <form onSubmit={submeter} noValidate className="w-full max-w-sm space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-card">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-700 text-white">
            <IconeMarca className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">KwanzaMarket POS</h1>
            <p className="text-xs text-slate-500">Entre com a sua conta</p>
          </div>
        </div>
        {erro && <Aviso tom="vermelho">{erro}</Aviso>}
        <Campo rotulo="Email" obrigatorio>
          {(p) => <Entrada {...p} type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} data-autofocus />}
        </Campo>
        <Campo rotulo="Palavra-passe" obrigatorio>
          {(p) => <Entrada {...p} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
        </Campo>
        <Botao type="submit" className="w-full" aCarregar={aEntrar}>
          <Lock className="h-4 w-4" /> Entrar
        </Botao>
      </form>
    </div>
  );
}
