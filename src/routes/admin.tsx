import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Eye, EyeOff, Trash2 } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { appSupabase } from "@/lib/supabase-app";
import {
  loadAdminDashboard,
  deletePlatformStores,
  savePlatformTrialDays,
  updateActivePlanEndDates,
  updatePlatformStore,
} from "@/lib/platform.server";

export const Route = createFileRoute("/admin")({ component: AdminPage });

type AdminDashboard = {
  authorized: true;
  adminEmail: string;
  settings: { trialDays: number; monthlyPrice: number };
  metrics: {
    stores: number;
    storesLoggedInToday: number;
    trial: number;
    paid: number;
    activeSubscriptions: number;
    planDateTargets: number;
    activeCustomers: number;
    receivedThisMonth: number;
  };
  stores: {
    id: string;
    name: string;
    slug: string;
    business_type: string;
    owner_id: string;
    ownerEmail: string;
    ownerWhatsApp: string;
    ownerLastSignInAt: string | null;
    ownerLoggedInToday: boolean;
    customerCount: number;
    created_at: string;
    subscription: {
      store_id: string;
      plan_key: string;
      status: string;
      trial_ends_at: string | null;
      current_period_ends_at: string | null;
      payment_method: string | null;
    } | null;
  }[];
};
type AdminAccessResult = {
  authorized: false;
  configured: boolean;
  reason: "configuration_or_session" | "admin_lookup_failed" | "not_authorized";
  lookupIssue?: "invalid_key" | "table_missing" | "permission_denied" | "query_failed";
};
type StoreEdit = { name: string; trialDays: string };

function adminAccessMessage(result: AdminAccessResult) {
  if (!result.configured)
    return "O servidor ainda não recebeu as configurações do Supabase. Confira SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY e o segredo CARIMBOU_SUPABASE_SECRET_KEY (ou KEYSUP) na publicação da Lovable.";
  if (result.reason === "admin_lookup_failed" && result.lookupIssue === "invalid_key")
    return "A chave privada configurada na Lovable foi recusada pelo Supabase. Atualize CARIMBOU_SUPABASE_SECRET_KEY com a chave secreta deste mesmo projeto Supabase e publique novamente.";
  if (result.reason === "admin_lookup_failed" && result.lookupIssue === "table_missing")
    return "O servidor conectou ao Supabase, mas não encontrou platform_admins. A tabela precisa existir no projeto Supabase usado pela publicação.";
  if (result.reason === "admin_lookup_failed" && result.lookupIssue === "permission_denied")
    return "A chave privada foi reconhecida, mas não tem permissão para consultar platform_admins. Configure uma chave secreta/service role do projeto Supabase.";
  if (result.reason === "admin_lookup_failed")
    return "Sua sessão foi reconhecida, mas o servidor não conseguiu consultar a lista de administradores. Confira se a chave privada do Supabase está correta e se a tabela platform_admins está disponível.";
  if (result.reason === "not_authorized")
    return "Esta conta entrou, mas o e-mail não está autorizado como administrador. Confira se empresafidely@gmail.com está ativo na tabela platform_admins.";
  return "Não consegui validar sua sessão com o Supabase. Entre novamente. Se continuar, confira as configurações do Supabase no servidor da publicação.";
}

function money(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function dateTimeSaoPaulo(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function AdminPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [accessToken, setAccessToken] = useState("");
  const [dashboard, setDashboard] = useState<AdminDashboard | null>(null);
  const [trialDays, setTrialDays] = useState("7");
  const [activePlanEndAt, setActivePlanEndAt] = useState("");
  const [edits, setEdits] = useState<Record<string, StoreEdit>>({});
  const [selectedStoreIds, setSelectedStoreIds] = useState<Set<string>>(() => new Set());
  const [deleteModalIds, setDeleteModalIds] = useState<string[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function load(token: string) {
    setLoading(true);
    const result = await loadAdminDashboard({ data: { accessToken: token } });
    if ("authorized" in result && result.authorized) {
      const data = result as unknown as AdminDashboard & { error?: string };
      if (data.error) {
        setDashboard(null);
        setNotice(data.error);
      } else {
        setDashboard(data);
        setSelectedStoreIds(new Set());
        setTrialDays(String(data.settings.trialDays));
        setEdits(
          Object.fromEntries(
            data.stores.map((store) => [
              store.id,
              { name: store.name, trialDays: String(data.settings.trialDays) },
            ]),
          ),
        );
        setNotice("");
      }
    } else {
      setDashboard(null);
      setNotice(adminAccessMessage(result as AdminAccessResult));
    }
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    void appSupabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const token = data.session?.access_token ?? "";
      if (token) {
        setAccessToken(token);
        void load(token);
      } else setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    const { data, error } = await appSupabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    setBusy(false);
    if (error || !data.session) {
      setNotice(error?.message ?? "Não foi possível entrar.");
      return;
    }
    const token = data.session.access_token;
    setAccessToken(token);
    await load(token);
  }

  async function saveTrialSettings(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const result = await savePlatformTrialDays({
      data: { accessToken, trialDays: Number(trialDays) },
    });
    setBusy(false);
    setNotice(result.success ? "Padrão de teste grátis salvo para novas lojas." : result.message);
    if (result.success) await load(accessToken);
  }

  async function saveActivePlanEndDates(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activePlanEndAt || !dashboard) return;
    const date = new Date(activePlanEndAt);
    if (Number.isNaN(date.getTime())) {
      setNotice("Escolha uma data e horário válidos.");
      return;
    }
    const count = dashboard.metrics.planDateTargets;
    if (
      !window.confirm(
        `Aplicar ${date.toLocaleString("pt-BR")} como vencimento para ${count} loja(s) com acesso por teste ou assinatura ativa? Use uma data passada para simular o bloqueio.`,
      )
    )
      return;
    setBusy(true);
    const result = await updateActivePlanEndDates({
      data: { accessToken, currentPeriodEndsAt: date.toISOString() },
    });
    setBusy(false);
    setNotice(
      result.success
        ? `Data atualizada para ${result.updatedCount} loja(s). Reabra ou atualize o painel da loja para conferir o bloqueio.`
        : result.message,
    );
    if (result.success) await load(accessToken);
  }

  async function saveStore(storeId: string) {
    const edit = edits[storeId];
    if (!edit) return;
    const currentStore = dashboard?.stores.find((store) => store.id === storeId);
    const trialEditable =
      currentStore?.subscription && ["trial", "expired"].includes(currentStore.subscription.status);
    setBusy(true);
    const result = await updatePlatformStore({
      data: {
        accessToken,
        storeId,
        name: edit.name,
        ...(trialEditable ? { trialDays: Number(edit.trialDays) } : {}),
      },
    });
    setBusy(false);
    setNotice(result.success ? "Loja atualizada." : result.message);
    if (result.success) await load(accessToken);
  }

  async function deleteSelectedStores() {
    if (!deleteModalIds || deleteModalIds.length === 0) return;
    if (!accessToken) {
      setNotice("Sua sessão expirou. Entre novamente para continuar.");
      setDeleteModalIds(null);
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const result = await deletePlatformStores({
        data: { accessToken, storeIds: deleteModalIds },
      });
      setDeleteModalIds(null);
      if ("deletedIds" in result && result.deletedIds.length > 0) {
        const deletedIds = new Set(result.deletedIds);
        setSelectedStoreIds((current) => new Set([...current].filter((id) => !deletedIds.has(id))));
        await load(accessToken);
      }
      const failureDetails =
        "failed" in result && result.failed.length > 0
          ? result.failed
              .map(({ storeId, message }) => {
                const storeName = dashboard?.stores.find((store) => store.id === storeId)?.name;
                return `${storeName ?? "Loja selecionada"}: ${message}`;
              })
              .join(" ")
          : "";
      setNotice(failureDetails ? `${result.message} ${failureDetails}` : result.message);
    } catch {
      setNotice("Não consegui concluir a exclusão. Atualize a página e tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await appSupabase.auth.signOut();
    setDashboard(null);
    setAccessToken("");
    setPassword("");
    setNotice("Sessão encerrada.");
  }

  return (
    <main className="min-h-screen bg-[#f7f8fc] px-4 py-8 text-[#111a38] sm:px-6">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <a href="/" className="text-xl font-extrabold text-[#14255c]">
              <BrandMark />
            </a>
            <p className="mt-1 text-sm text-slate-600">Administração da plataforma</p>
          </div>
          {dashboard && (
            <button
              type="button"
              onClick={() => void signOut()}
              className="min-h-10 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-[#14255c]"
            >
              Sair
            </button>
          )}
        </header>

        {loading ? (
          <p role="status" className="mt-8 rounded-2xl bg-white p-5 text-slate-600">
            Carregando…
          </p>
        ) : !dashboard ? (
          <section className="mx-auto mt-10 max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Acesso restrito
            </p>
            <h1 className="mt-2 text-2xl font-extrabold text-[#14255c]">
              Entrar como administrador
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Use a conta autorizada para acompanhar lojas, clientes e pagamentos.
            </p>
            <form onSubmit={signIn} className="mt-6 space-y-4">
              <label className="block text-sm font-semibold text-[#14255c]">
                E-mail
                <input
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4"
                />
              </label>
              <label className="block text-sm font-semibold text-[#14255c]">
                Senha
                <span className="relative mt-2 block">
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    className="min-h-12 w-full rounded-xl border border-slate-300 px-4 pr-12"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((visible) => !visible)}
                    className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-xl text-slate-600 hover:text-[#14255c] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#14255c]"
                  >
                    {showPassword ? (
                      <EyeOff aria-hidden="true" className="size-5" />
                    ) : (
                      <Eye aria-hidden="true" className="size-5" />
                    )}
                  </button>
                </span>
              </label>
              <button
                disabled={busy}
                className="min-h-12 w-full rounded-xl bg-[#14255c] px-4 font-bold text-white disabled:opacity-60"
              >
                {busy ? "Entrando…" : "Entrar"}
              </button>
            </form>
            {notice && (
              <p role="status" className="mt-4 rounded-xl bg-[#eef1fb] p-3 text-sm text-[#14255c]">
                {notice}
              </p>
            )}
          </section>
        ) : (
          <>
            <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Visão geral
                </p>
                <h1 className="mt-1 text-3xl font-extrabold text-[#14255c]">Plataforma</h1>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-sm text-slate-600">{dashboard.adminEmail}</p>
                <button
                  type="button"
                  disabled={loading || busy}
                  onClick={() => void load(accessToken)}
                  className="min-h-10 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-[#14255c] disabled:opacity-50"
                >
                  Atualizar dados
                </button>
              </div>
            </div>

            <section className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-7">
              {[
                ["Lojas", dashboard.metrics.stores],
                ["Responsáveis que entraram hoje", dashboard.metrics.storesLoggedInToday],
                ["Em teste grátis", dashboard.metrics.trial],
                ["Planos ativos", dashboard.metrics.paid],
                ["Planos mensais", "R$ 19,90–59,90"],
                ["Clientes nas lojas ativas", dashboard.metrics.activeCustomers],
                ["Recebido neste mês", money(dashboard.metrics.receivedThisMonth)],
              ].map(([label, value]) => (
                <article
                  key={String(label)}
                  className="rounded-2xl border border-slate-200 bg-white p-4"
                >
                  <p className="text-sm text-slate-600">{label}</p>
                  <p className="mt-2 text-2xl font-extrabold text-[#14255c]">{value}</p>
                </article>
              ))}
            </section>
            <p className="mt-2 text-xs leading-5 text-slate-500">
              “Entraram hoje” usa o último login do responsável, no horário de Brasília. Não conta
              cada abertura da página nem os logins de atendentes. Use “Atualizar dados” para
              consultar de novo.
            </p>

            <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-[#14255c]">Teste grátis padrão</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Vale para novas lojas. Você também pode ajustar lojas em teste na lista.
                  </p>
                </div>
                <form onSubmit={saveTrialSettings} className="flex items-end gap-2">
                  <label className="text-sm font-semibold text-[#14255c]">
                    Dias
                    <input
                      type="number"
                      min={1}
                      max={90}
                      value={trialDays}
                      onChange={(event) => setTrialDays(event.target.value)}
                      className="mt-1 min-h-11 w-24 rounded-xl border border-slate-300 px-3"
                    />
                  </label>
                  <button
                    disabled={busy}
                    className="min-h-11 rounded-xl bg-[#14255c] px-4 text-sm font-bold text-white disabled:opacity-60"
                  >
                    Salvar
                  </button>
                </form>
              </div>
            </section>

            <section className="mt-4 rounded-2xl border border-amber-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="max-w-2xl">
                  <h2 className="text-lg font-bold text-[#14255c]">
                    Testar vencimento dos planos ativos
                  </h2>
                  <p className="mt-1 text-sm leading-6 text-slate-600">
                    Define a mesma data para todas as lojas em teste ou com assinatura ativa (
                    {dashboard.metrics.planDateTargets}). Uma data passada simula o bloqueio; uma
                    data futura permite conferir a liberação. Isso altera o acesso real dessas lojas
                    até a data ser atualizada novamente.
                  </p>
                </div>
                <form
                  onSubmit={saveActivePlanEndDates}
                  className="flex w-full flex-wrap items-end gap-2 sm:w-auto"
                >
                  <label className="min-w-56 flex-1 text-sm font-semibold text-[#14255c] sm:flex-none">
                    Vencimento para todos
                    <input
                      type="datetime-local"
                      value={activePlanEndAt}
                      onChange={(event) => setActivePlanEndAt(event.target.value)}
                      required
                      className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3"
                    />
                  </label>
                  <button
                    disabled={busy}
                    className="min-h-11 rounded-xl bg-[#14255c] px-4 text-sm font-bold text-white disabled:opacity-60"
                  >
                    Aplicar aos planos ativos
                  </button>
                </form>
              </div>
            </section>

            <section className="mt-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#14255c]">Lojistas</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Nome, contato, situação do plano e prazo de teste.
                  </p>
                </div>
                <span className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-slate-600">
                  {dashboard.stores.length} lojas
                </span>
              </div>
              {dashboard.stores.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                  <label className="flex min-h-10 items-center gap-3 text-sm font-semibold text-[#14255c]">
                    <input
                      type="checkbox"
                      checked={
                        dashboard.stores.length > 0 &&
                        dashboard.stores.every((store) => selectedStoreIds.has(store.id))
                      }
                      onChange={(event) =>
                        setSelectedStoreIds(
                          event.target.checked
                            ? new Set(dashboard.stores.map((store) => store.id))
                            : new Set(),
                        )
                      }
                      className="size-5 accent-[#14255c]"
                    />
                    Selecionar todos os lojistas ({dashboard.stores.length})
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-sm text-slate-600">
                      {selectedStoreIds.size} selecionado(s)
                    </span>
                    <button
                      type="button"
                      disabled={selectedStoreIds.size === 0 || busy}
                      onClick={() => setDeleteModalIds([...selectedStoreIds])}
                      className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-red-700 px-4 text-sm font-bold text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Trash2 aria-hidden="true" className="size-4" />
                      Excluir selecionados
                    </button>
                  </div>
                </div>
              )}
              {dashboard.stores.length === 0 ? (
                <p className="mt-3 rounded-2xl bg-white p-5 text-slate-600">
                  Nenhuma loja cadastrada ainda.
                </p>
              ) : (
                <ul className="mt-3 grid gap-3 lg:grid-cols-2">
                  {dashboard.stores.map((store) => {
                    const edit = edits[store.id] ?? {
                      name: store.name,
                      trialDays: String(dashboard.settings.trialDays),
                    };
                    const trialEditable =
                      store.subscription &&
                      ["trial", "expired"].includes(store.subscription.status);
                    return (
                      <li
                        key={store.id}
                        className="rounded-2xl border border-slate-200 bg-white p-5"
                      >
                        <label className="mb-3 flex min-h-9 items-center gap-2 text-sm font-semibold text-slate-600">
                          <input
                            type="checkbox"
                            checked={selectedStoreIds.has(store.id)}
                            onChange={(event) =>
                              setSelectedStoreIds((current) => {
                                const next = new Set(current);
                                if (event.target.checked) next.add(store.id);
                                else next.delete(store.id);
                                return next;
                              })
                            }
                            className="size-5 accent-[#14255c]"
                          />
                          Selecionar lojista
                        </label>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                              {store.business_type || "Loja"}
                            </p>
                            <h3 className="mt-1 text-lg font-bold text-[#14255c]">{store.name}</h3>
                            <p className="mt-1 text-sm text-slate-600">
                              {store.ownerEmail || "E-mail do dono indisponível"}
                            </p>
                            {store.ownerWhatsApp ? (
                              <a
                                href={`https://wa.me/${store.ownerWhatsApp.replace(/\D/g, "")}`}
                                target="_blank"
                                rel="noreferrer"
                                className="mt-2 inline-flex min-h-10 items-center rounded-xl bg-emerald-700 px-3 text-sm font-bold text-white hover:bg-emerald-800"
                              >
                                Conversar no WhatsApp
                              </a>
                            ) : (
                              <p className="mt-2 text-sm text-slate-500">WhatsApp não informado</p>
                            )}
                            <p className="mt-1 text-xs text-slate-500">
                              Criada em {new Date(store.created_at).toLocaleDateString("pt-BR")}
                            </p>
                            <div className="mt-3 grid gap-2 sm:grid-cols-2">
                              <div className="rounded-xl bg-slate-50 px-3 py-2">
                                <p className="text-xs font-semibold text-slate-500">Último login</p>
                                <p className="mt-1 text-sm font-bold text-[#14255c]">
                                  {store.ownerLastSignInAt
                                    ? dateTimeSaoPaulo(store.ownerLastSignInAt)
                                    : "Ainda não entrou"}
                                </p>
                                {store.ownerLoggedInToday && (
                                  <span className="mt-1 inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
                                    Entrou hoje
                                  </span>
                                )}
                              </div>
                              <div className="rounded-xl bg-slate-50 px-3 py-2">
                                <p className="text-xs font-semibold text-slate-500">
                                  Clientes cadastrados
                                </p>
                                <p className="mt-1 text-sm font-bold text-[#14255c]">
                                  {store.customerCount}
                                  {store.customerCount === 1 ? " cliente" : " clientes"}
                                </p>
                              </div>
                            </div>
                          </div>
                          <span className="rounded-full bg-[#eef1fb] px-3 py-1 text-xs font-bold text-[#14255c]">
                            {store.subscription?.status ?? "sem plano"}
                          </span>
                        </div>
                        {store.subscription?.trial_ends_at && (
                          <p className="mt-3 text-sm text-slate-600">
                            Teste até{" "}
                            {new Date(store.subscription.trial_ends_at).toLocaleDateString("pt-BR")}
                          </p>
                        )}
                        {store.subscription?.current_period_ends_at && (
                          <p className="mt-1 text-sm text-slate-600">
                            Plano até{" "}
                            {new Date(store.subscription.current_period_ends_at).toLocaleDateString(
                              "pt-BR",
                            )}
                          </p>
                        )}
                        <label className="mt-4 block text-sm font-semibold text-[#14255c]">
                          Nome do estabelecimento
                          <input
                            value={edit.name}
                            onChange={(event) =>
                              setEdits((current) => ({
                                ...current,
                                [store.id]: { ...edit, name: event.target.value },
                              }))
                            }
                            maxLength={80}
                            className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3"
                          />
                        </label>
                        {trialEditable && (
                          <label className="mt-3 block text-sm font-semibold text-[#14255c]">
                            Dias de teste a partir de hoje
                            <input
                              type="number"
                              min={1}
                              max={90}
                              value={edit.trialDays}
                              onChange={(event) =>
                                setEdits((current) => ({
                                  ...current,
                                  [store.id]: { ...edit, trialDays: event.target.value },
                                }))
                              }
                              className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3"
                            />
                          </label>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void saveStore(store.id)}
                          className="mt-3 min-h-11 rounded-xl border border-slate-300 px-4 text-sm font-bold text-[#14255c] disabled:opacity-60"
                        >
                          Salvar alterações
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
            {notice && (
              <p role="status" className="mt-4 rounded-xl bg-[#eef1fb] p-3 text-sm text-[#14255c]">
                {notice}
              </p>
            )}
            {deleteModalIds && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
                role="presentation"
                onMouseDown={(event) => {
                  if (event.target === event.currentTarget && !busy) setDeleteModalIds(null);
                }}
              >
                <section
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="delete-stores-title"
                  className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-8"
                >
                  <h2 id="delete-stores-title" className="text-2xl font-extrabold text-red-800">
                    Excluir {deleteModalIds.length === 1 ? "lojista" : "lojistas"}?
                  </h2>
                  <p className="mt-3 leading-6 text-slate-700">
                    Esta ação remove permanentemente a loja e os dados operacionais associados, como
                    clientes, cartões, carimbos e mensagens. O login do responsável e o histórico
                    financeiro do Fidely serão preservados.
                  </p>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    O sistema tentará cancelar assinaturas recorrentes e cobranças Pix pendentes no
                    Mercado Pago primeiro. Se algum cancelamento falhar, aquela loja não será
                    excluída.
                  </p>
                  <ul className="mt-4 max-h-40 space-y-1 overflow-y-auto rounded-xl bg-slate-50 p-3 text-sm font-semibold text-[#14255c]">
                    {dashboard?.stores
                      .filter((store) => deleteModalIds.includes(store.id))
                      .map((store) => (
                        <li key={store.id}>{store.name}</li>
                      ))}
                  </ul>
                  <div className="mt-6 flex flex-wrap justify-end gap-3">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setDeleteModalIds(null)}
                      className="min-h-11 rounded-xl border border-slate-300 px-4 font-semibold text-[#14255c] disabled:opacity-50"
                    >
                      Manter lojista(s)
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void deleteSelectedStores()}
                      className="min-h-11 rounded-xl bg-red-700 px-4 font-bold text-white hover:bg-red-800 disabled:opacity-50"
                    >
                      {busy ? "Excluindo…" : "Confirmar exclusão"}
                    </button>
                  </div>
                </section>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
