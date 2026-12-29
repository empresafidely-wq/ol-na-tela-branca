import { Link, useNavigate } from "@tanstack/react-router";
import { appSupabase } from "@/lib/supabase-app";

const items = [
  ["/painel", "Início"],
  ["/clientes", "Clientes"],
  ["/mensagens", "Mensagens"],
  ["/equipe", "Equipe"],
  ["/configuracoes", "Configurações"],
  ["/planos", "Planos"],
] as const;

export function PanelNav() {
  return (
    <nav aria-label="Navegação da loja" className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 py-2">
        {items.map(([to, label]) => (
          <Link
            key={to}
            to={to}
            activeProps={{ className: "bg-[#14255c] text-white" }}
            className="inline-flex min-h-11 shrink-0 items-center rounded-xl px-3 text-sm font-semibold text-[#14255c] hover:bg-[#eef1fb]"
          >
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

export function PanelFrame({
  children,
  title,
  storeName,
}: {
  children: React.ReactNode;
  title: string;
  storeName?: string | undefined;
}) {
  const navigate = useNavigate();

  async function signOut() {
    await appSupabase.auth.signOut();
    await navigate({ href: "/" });
  }

  return (
    <main className="min-h-screen bg-[#f7f8fc] text-[#111a38]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link to="/" className="text-xl font-extrabold text-[#14255c]">
            Carimbou<span className="text-[#ff5c26">.</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden text-right text-sm font-semibold text-slate-600 sm:inline">
              {storeName}
            </span>
            <button
              onClick={() => void signOut()}
              className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-[#14255c]"
            >
              Sair
            </button>
          </div>
        </div>
      </header>
      <PanelNav />
      <div className="mx-auto max-w-6xl px-5 py-7">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Painel da loja</p>
        <h1 className="mt-1 text-3xl font-extrabold text-[#14255c]">{title}</h1>
        {children}
      </div>
    </main>
  );
}

export function PanelState({
  loading,
  error,
  children,
}: {
  loading: boolean;
  error: string;
  children: React.ReactNode;
}) {
  if (loading)
    return (
      <p role="status" className="mt-6 rounded-2xl bg-white p-5 text-slate-600">
        Carregando dados da loja…
      </p>
    );
  if (error)
    return (
      <p role="alert" className="mt-6 rounded-2xl bg-amber-50 p-5 text-amber-950">
        {error}
      </p>
    );
  return <>{children}</>;
}
