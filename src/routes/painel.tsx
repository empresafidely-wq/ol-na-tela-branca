import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { appSupabase } from "@/lib/supabase-app";

type Store = {
  id: string;
  name: string;
  slug: string;
  brand_color: string;
  stamp_interval_minutes: number;
  max_stamps_per_day: number;
  inactive_days: number;
};
type Program = { reward_name: string; stamps_required: number; version: number };

export const Route = createFileRoute("/painel")({ component: DashboardPage });

function DashboardPage() {
  const navigate = useNavigate();
  const [store, setStore] = useState<Store | null>(null);
  const [program, setProgram] = useState<Program | null>(null);
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("Carregando dados da loja…");
  const [busy, setBusy] = useState(true);
  const [editingCard, setEditingCard] = useState(false);
  const [savingCard, setSavingCard] = useState(false);
  const [cardMessage, setCardMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      const {
        data: { user },
      } = await appSupabase.auth.getUser();
      if (!user) {
        await navigate({ href: "/entrar" });
        return;
      }
      setEmail(user.email ?? "");
      const { data, error } = await appSupabase
        .from("stores")
        .select("id,name,slug,brand_color,stamp_interval_minutes,max_stamps_per_day,inactive_days")
        .limit(2);
      if (!active) return;
      if (error)
        setNotice(
          "Não foi possível carregar sua loja. Confira se a migração do Carimbou foi aplicada ao Supabase.",
        );
      else if (!data?.length)
        setNotice("Ainda não há loja vinculada a esta conta. Crie seu cartão para começar.");
      else if (data.length > 1)
        setNotice(
          "Esta conta tem mais de uma loja. A seleção de lojas ainda está sendo preparada.",
        );
      else {
        const current = data[0] as Store;
        setStore(current);
        const { data: programData, error: programError } = await appSupabase
          .from("programs")
          .select("reward_name,stamps_required,version")
          .eq("store_id", current.id)
          .eq("active", true)
          .maybeSingle();
        if (active && !programError && programData) setProgram(programData as Program);
        if (active) setNotice("");
      }
      setBusy(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, [navigate]);

  async function signOut() {
    await appSupabase.auth.signOut();
    await navigate({ href: "/" });
  }

  async function saveCard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!store || !program) return;
    const form = new FormData(event.currentTarget);
    setSavingCard(true);
    setCardMessage("");
    const { error } = await appSupabase.rpc("update_store_card", {
      p_store_id: store.id,
      p_reward_name: String(form.get("reward_name") ?? "").trim(),
      p_stamps_required: Number(form.get("stamps_required")),
      p_brand_color: String(form.get("brand_color") ?? ""),
    });
    setSavingCard(false);
    if (error) {
      setCardMessage(`Não foi possível salvar: ${error.message}`);
      return;
    }
    setStore({ ...store, brand_color: String(form.get("brand_color")) });
    setProgram({
      reward_name: String(form.get("reward_name")).trim(),
      stamps_required: Number(form.get("stamps_required")),
      version: program.version + 1,
    });
    setEditingCard(false);
    setCardMessage("Cartão atualizado. Os ciclos que já começaram mantêm as regras anteriores.");
  }

  return (
    <main className="min-h-screen bg-[#f7f8fc] text-[#111a38]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link to="/" className="text-xl font-extrabold text-[#14255c]">
            Carimbou<span className="text-[#ff5c26]">.</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-slate-600 sm:inline">{email}</span>
            <button
              onClick={signOut}
              className="min-h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold"
            >
              Sair
            </button>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-5 py-8">
        <p className="text-sm font-semibold text-slate-500">PAINEL DA LOJA</p>
        <h1 className="mt-2 text-3xl font-bold text-[#14255c]">{store?.name ?? "Bem-vindo"}</h1>
        {notice && (
          <div
            role="status"
            className="mt-6 rounded-2xl border border-[#d6dcf0] bg-white p-5 text-slate-700"
          >
            {notice}
            {!busy && !store && (
              <div className="mt-4">
                <Link
                  to="/criar"
                  className="inline-flex min-h-11 items-center rounded-xl bg-[#ff5c26] px-5 font-bold text-white"
                >
                  Criar meu cartão
                </Link>
              </div>
            )}
          </div>
        )}
        {store && (
          <>
            <section className="mt-6 grid gap-4 md:grid-cols-[1.2fr_.8fr]">
              <div
                className="rounded-3xl p-6 text-white"
                style={{ backgroundColor: store.brand_color }}
              >
                <p className="text-sm font-semibold text-white/75">SEU PROGRAMA</p>
                <h2 className="mt-2 text-2xl font-bold">
                  {program?.reward_name ?? "Prêmio não configurado"}
                </h2>
                <p className="mt-2">
                  {program
                    ? `${program.stamps_required} carimbos para completar`
                    : "Confira a configuração do programa."}
                </p>
                {!editingCard && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCard(true);
                      setCardMessage("");
                    }}
                    className="mt-5 min-h-11 rounded-xl bg-white px-4 font-bold text-[#14255c]"
                  >
                    Personalizar cartão
                  </button>
                )}
              </div>
              <div className="rounded-3xl border border-slate-200 bg-white p-6">
                <p className="text-sm font-semibold text-slate-500">QR DO BALCÃO</p>
                <h2 className="mt-2 text-xl font-bold text-[#14255c]">Convide clientes</h2>
                <p className="mt-2 break-all text-sm text-slate-600">
                  {typeof window !== "undefined"
                    ? `${window.location.origin}/c/${store.slug}`
                    : `/c/${store.slug}`}
                </p>
                <p className="mt-4 rounded-xl bg-[#fff0ea] p-3 text-sm leading-6 text-[#7f2a0d]">
                  A impressão do QR fica indisponível até o gerador ser instalado e validado. Copie
                  o endereço acima para compartilhar por enquanto.
                </p>
              </div>
            </section>
            {editingCard && program && (
              <form
                onSubmit={saveCard}
                className="mt-5 rounded-3xl border border-slate-200 bg-white p-6"
              >
                <h2 className="text-xl font-bold text-[#14255c]">Personalizar cartão</h2>
                <label className="mt-5 block text-sm font-semibold">
                  Nome do prêmio
                  <input
                    required
                    minLength={2}
                    maxLength={120}
                    name="reward_name"
                    defaultValue={program.reward_name}
                    className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4"
                  />
                </label>
                <label className="mt-4 block text-sm font-semibold">
                  Carimbos necessários
                  <select
                    name="stamps_required"
                    defaultValue={program.stamps_required}
                    className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4"
                  >
                    {[5, 8, 10].map((count) => (
                      <option key={count} value={count}>
                        {count} carimbos
                      </option>
                    ))}
                  </select>
                </label>
                <label className="mt-4 block text-sm font-semibold">
                  Cor
                  <input
                    name="brand_color"
                    type="color"
                    defaultValue={store.brand_color}
                    className="mt-2 block size-12 rounded-lg border border-slate-300"
                  />
                </label>
                <p className="mt-4 text-sm text-slate-600">
                  As mudanças valem para o próximo ciclo dos cartões em andamento.
                </p>
                <div className="mt-5 flex gap-3">
                  <button
                    disabled={savingCard}
                    className="min-h-11 rounded-xl bg-[#14255c] px-5 font-bold text-white"
                  >
                    {savingCard ? "Salvando…" : "Salvar cartão"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingCard(false)}
                    className="min-h-11 rounded-xl border border-slate-300 px-5 font-bold text-[#14255c]"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            )}
            {cardMessage && (
              <p
                role="status"
                className="mt-3 rounded-xl bg-[#eef1fb] p-3 text-sm leading-6 text-[#14255c]"
              >
                {cardMessage}
              </p>
            )}
            <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-6">
              <h2 className="text-xl font-bold text-[#14255c]">Primeiros passos</h2>
              <ol className="mt-4 space-y-3 text-slate-700">
                <li>1. Compartilhe o endereço da sua loja com clientes.</li>
                <li>2. Cadastre um cliente pelo fluxo de entrada do cartão.</li>
                <li>3. Registre o primeiro carimbo no painel.</li>
              </ol>
              <p className="mt-5 text-sm text-slate-500">
                Números de clientes e visitas aparecerão quando houver dados reais da loja.
              </p>
            </section>
            <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-6">
              <h2 className="font-bold text-[#14255c]">Configurações atuais</h2>
              <p className="mt-2 text-sm text-slate-600">
                Máximo de {store.max_stamps_per_day} carimbo(s) por dia · intervalo de{" "}
                {store.stamp_interval_minutes} minutos · cliente inativo após {store.inactive_days}{" "}
                dias
              </p>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
