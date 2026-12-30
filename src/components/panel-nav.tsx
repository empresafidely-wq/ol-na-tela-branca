import { Link, useNavigate } from "@tanstack/react-router";
import { appSupabase } from "@/lib/supabase-app";
import { BrandMark } from "@/components/brand-mark";

const items = [
  ["/painel", "Início"],
  ["/clientes", "Clientes"],
  ["/mensagens", "Mensagens"],
  ["/equipe", "Equipe"],
  ["/configuracoes", "Configurações"],
  ["/planos", "Planos"],
  ["/suporte", "Suporte 24h"],
] as const;

export function PanelNav({ blocked = false }: { blocked?: boolean }) {
  return (
    <nav aria-label="Navegação da loja" className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 py-2">
        {items.map(([to, label]) =>
          blocked && to !== "/planos" ? (
            <span
              key={to}
              aria-disabled="true"
              className="inline-flex min-h-11 shrink-0 items-center rounded-xl px-3 text-sm font-semibold text-slate-400"
            >
              {label}
            </span>
          ) : (
            <Link
              key={to}
              to={to}
              activeProps={{ className: "bg-[#14255c] text-white" }}
              className="inline-flex min-h-11 shrink-0 items-center rounded-xl px-3 text-sm font-semibold text-[#14255c] hover:bg-[#eef1fb]"
            >
              {label}
            </Link>
          ),
        )}
      </div>
    </nav>
  );
}

export function PanelFrame({
  children,
  title,
  storeName,
  blocked = false,
  accessStatus,
}: {
  children: React.ReactNode;
  title: string;
  storeName?: string | undefined;
  blocked?: boolean;
  accessStatus?: string | null | undefined;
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
            <BrandMark />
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
      <PanelNav blocked={blocked} />
      <div
        className={blocked ? "pointer-events-none select-none blur-sm" : ""}
        aria-hidden={blocked}
      >
        <div className="mx-auto max-w-6xl px-5 py-7">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Painel da loja</p>
          <h1 className="mt-1 text-3xl font-extrabold text-[#14255c]">{title}</h1>
          {children}
        </div>
      </div>
      {blocked && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="plan-lock-title"
        >
          <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-8">
            <p className="text-sm font-bold uppercase tracking-wide text-[#ff5c26]">Fidely</p>
            <h2 id="plan-lock-title" className="mt-2 text-2xl font-extrabold text-[#14255c]">
              {accessStatus === "trial"
                ? "Seu teste grátis terminou"
                : accessStatus === "past_due"
                  ? "Precisamos regularizar seu plano"
                  : accessStatus === "cancelled"
                    ? "Seu plano foi encerrado"
                    : "Escolha um plano para continuar"}
            </h2>
            <p className="mt-3 leading-6 text-slate-600">
              Seus dados continuam salvos. Acesse Planos para escolher como continuar usando a
              fidelidade da sua loja.
            </p>
            <div className="mt-6 grid gap-3">
              <Link
                to="/planos"
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#ff5c26] px-5 font-bold text-white hover:bg-[#e94c1b]"
              >
                Ver planos e pagamento
              </Link>
              <button
                type="button"
                onClick={() => void signOut()}
                className="min-h-11 rounded-xl border border-slate-300 px-5 font-semibold text-[#14255c]"
              >
                Sair da conta
              </button>
            </div>
          </section>
        </div>
      )}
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
