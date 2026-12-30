import Link from "next/link";

export default function NaoEncontrado() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-5xl font-bold text-brand-700">404</p>
      <h1 className="text-xl font-semibold text-slate-900">Página não encontrada</h1>
      <p className="text-sm text-slate-500">O endereço que abriu não existe neste sistema.</p>
      <Link href="/" className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800">
        Voltar ao Dashboard
      </Link>
    </div>
  );
}
