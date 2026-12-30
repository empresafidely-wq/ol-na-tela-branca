import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Gift, Heart, Sparkles, Store } from "lucide-react";
import { appSupabase, errorMessage } from "@/lib/supabase-app";

export const Route = createFileRoute("/criar")({ component: CreateStorePage });

const draftKey = "carimbou.store-draft.v1";
type Draft = {
  name: string;
  business: string;
  color: string;
  reward: string;
  required: string;
  step: number;
};
const emptyDraft: Draft = {
  name: "",
  business: "barbearia",
  color: "#14255c",
  reward: "",
  required: "8",
  step: 0,
};

function readDraft(): Draft {
  if (typeof window === "undefined") return emptyDraft;
  try {
    const value = window.sessionStorage.getItem(draftKey);
    if (!value) return emptyDraft;
    const draft = JSON.parse(value) as Partial<Draft>;
    return { ...emptyDraft, ...draft, step: Math.max(0, Math.min(Number(draft.step) || 0, 2)) };
  } catch {
    return emptyDraft;
  }
}

function CreateStorePage() {
  const navigate = useNavigate();
  const [draft] = useState(readDraft);
  const [name, setName] = useState(draft.name);
  const [business, setBusiness] = useState(draft.business);
  const [color, setColor] = useState(draft.color);
  const [reward, setReward] = useState(draft.reward);
  const [required, setRequired] = useState(draft.required);
  const [step, setStep] = useState(draft.step);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    void appSupabase.auth.getUser().then(({ data }) => {
      setSignedIn(Boolean(data.user));
      setCheckingAccess(false);
    });
  }, []);

  useEffect(() => {
    window.sessionStorage.setItem(
      draftKey,
      JSON.stringify({ name, business, color, reward, required, step }),
    );
  }, [name, business, color, reward, required, step]);

  function slugify(value: string) {
    return value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48);
  }

  async function activate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const {
      data: { user: currentUser },
    } = await appSupabase.auth.getUser();
    if (!currentUser) {
      const normalizedEmail = email.trim().toLowerCase();
      let access = await appSupabase.auth.signUp({ email: normalizedEmail, password });
      if (access.error && /already registered|already exists/i.test(access.error.message)) {
        access = await appSupabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
      }
      if (access.error) {
        setBusy(false);
        setMessage(errorMessage(access.error));
        return;
      }
      if (!access.data.session) {
        setBusy(false);
        setMessage(
          "O Supabase ainda está exigindo confirmação por e-mail. Confira a configuração de login e tente novamente.",
        );
        return;
      }
      setSignedIn(true);
    }
    const params = new URLSearchParams(window.location.search);
    const { error } = await appSupabase.rpc("create_store", {
      p_name: name.trim(),
      p_slug: slugify(name),
      p_business_type: business,
      p_reward_name: reward.trim(),
      p_stamps_required: Number(required),
      p_brand_color: color,
      p_utm_source: params.get("utm_source"),
      p_utm_medium: params.get("utm_medium"),
      p_utm_campaign: params.get("utm_campaign"),
      p_utm_content: params.get("utm_content"),
    });
    setBusy(false);
    if (error) {
      setMessage(
        error.message.includes("duplicate key")
          ? "Esse endereço de loja já está em uso. Altere o nome e tente novamente."
          : errorMessage(error),
      );
      return;
    }
    window.sessionStorage.removeItem(draftKey);
    await navigate({ href: "/painel" });
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#fbf8f6] px-4 py-5 text-[#202443] sm:px-6 sm:py-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-36 size-72 rounded-full bg-[#f4e4e2] opacity-70 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-8 size-80 rounded-full bg-[#e9e8f4] opacity-70 blur-3xl"
      />
      <div className="relative mx-auto max-w-5xl">
        <header className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight">
            <span className="grid size-9 place-items-center rounded-2xl bg-[#f8e5df] text-[#df654b]">
              <Heart aria-hidden="true" className="size-4 fill-current" />
            </span>
            <span>
              Carimbou<span className="text-[#e56b52]">.</span>
            </span>
          </Link>
          <span className="hidden items-center gap-2 rounded-full border border-white/80 bg-white/70 px-3.5 py-2 text-xs font-medium text-[#77778d] shadow-sm sm:inline-flex">
            <Sparkles aria-hidden="true" className="size-3.5 text-[#df8e70]" />
            Um carinho a cada visita
          </span>
        </header>

        <div className="mt-7 grid gap-5 lg:mt-12 lg:grid-cols-[0.92fr_1.08fr] lg:items-stretch lg:gap-8">
          <section className="rounded-[2rem] border border-white/80 bg-white/60 p-4 shadow-[0_18px_60px_-42px_rgba(44,37,67,0.25)] sm:p-6 lg:flex lg:flex-col lg:justify-between lg:p-8">
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="rounded-full bg-[#f7ece8] px-3 py-1.5 text-xs font-semibold text-[#a45e50]">
                  Uma ideia simples, muito especial
                </span>
                <span className="text-xs font-medium text-[#8b8998]">Prévia do cartão</span>
              </div>
              <div
                className="relative mt-4 overflow-hidden rounded-[1.6rem] p-5 text-white shadow-[0_20px_40px_-24px_rgba(25,29,65,0.55)] transition-colors sm:p-6"
                style={{ backgroundColor: color }}
              >
                <div className="absolute -right-8 -top-10 size-36 rounded-full border border-white/10 bg-white/5" />
                <div className="absolute -bottom-16 right-16 size-40 rounded-full border border-white/10" />
                <div className="relative flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-2xl border border-white/20 bg-gradient-to-br from-white/25 to-white/5 text-[#ffe5b7] shadow-inner">
                      {name ? (
                        <span className="text-lg font-extrabold">
                          {name.trim().slice(0, 1).toUpperCase()}
                        </span>
                      ) : (
                        <Store aria-hidden="true" className="size-5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-bold">{name || "Ateliê Aurora"}</p>
                      <p className="mt-0.5 text-xs text-white/70">Cartão fidelidade</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold leading-none">0/{required}</p>
                    <p className="mt-1 text-[11px] text-white/70">carimbos</p>
                  </div>
                </div>
                <div className="relative mt-5 grid grid-cols-5 gap-2 rounded-2xl bg-black/10 p-3 sm:gap-2.5 sm:p-4">
                  {Array.from({ length: Number(required) }, (_, index) => (
                    <span
                      key={index}
                      aria-hidden="true"
                      className="grid aspect-square max-h-10 place-items-center rounded-full border border-white/25 bg-white/[0.07] text-[10px] text-white/45"
                    >
                      {index + 1}
                    </span>
                  ))}
                </div>
                <div className="relative mt-4 flex items-end justify-between gap-3 border-t border-white/15 pt-4">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/60">
                      Um presente para você
                    </p>
                    <p className="mt-1 truncate text-sm font-semibold sm:text-base">
                      {reward || "Seu prêmio especial"}
                    </p>
                  </div>
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/15 text-[#ffe5b7]">
                    <Heart aria-hidden="true" className="size-4" />
                  </span>
                </div>
              </div>
            </div>
            <p className="mt-3 text-center text-xs text-[#898797] lg:mt-5">
              Exemplo ilustrativo. Depois você pode usar o nome, as cores e a logo da sua loja.
            </p>
          </section>

          <section className="rounded-[2rem] border border-[#eee8e6] bg-white p-5 shadow-[0_22px_70px_-46px_rgba(39,36,61,0.26)] sm:p-8 lg:p-10">
            <div className="flex items-center justify-between gap-4">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#a0746e]">
                Vamos criar sua fidelidade
              </p>
              <span className="rounded-full bg-[#f8f2f0] px-3 py-1.5 text-xs font-semibold text-[#786d78]">
                {step + 1} de 3
              </span>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2" aria-label={`Etapa ${step + 1} de 3`}>
              {[0, 1, 2].map((item) => (
                <span
                  key={item}
                  className={`h-1.5 rounded-full transition-colors ${item <= step ? "bg-[#d87965]" : "bg-[#eee9e8]"}`}
                />
              ))}
            </div>

            <form
              onSubmit={
                step === 2
                  ? activate
                  : (event) => {
                      event.preventDefault();
                      setStep((current) => Math.min(current + 1, 2));
                    }
              }
              className="mt-7"
            >
              <h1 className="text-[1.7rem] font-bold leading-tight tracking-tight text-[#252744] sm:text-3xl">
                {step === 0
                  ? "Como se chama o seu negócio?"
                  : step === 1
                    ? "Vamos escolher um mimo"
                    : "Seu cartão está quase pronto"}
              </h1>
              <p className="mt-2 text-sm leading-6 text-[#777789] sm:text-base">
                {step === 0
                  ? "Esse nome vai receber seus clientes no cartão digital."
                  : step === 1
                    ? "Personalize a recompensa e os carimbos no seu ritmo."
                    : "Crie seu acesso para guardar tudo e abrir o painel."}
              </p>

              {step === 0 && (
                <label className="mt-7 block text-sm font-semibold text-[#37364f]">
                  Nome do negócio
                  <input
                    autoFocus
                    required
                    minLength={2}
                    maxLength={80}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Ex.: Ateliê da Vila"
                    className="mt-2 min-h-14 w-full rounded-2xl border border-[#e8e2e0] bg-[#fffdfc] px-4 text-base font-medium outline-none transition placeholder:font-normal placeholder:text-[#b3afb5] focus:border-[#d87965] focus:ring-4 focus:ring-[#d87965]/10"
                  />
                  <span className="mt-2 block text-xs font-normal text-[#9693a0]">
                    Você pode mudar esse nome depois.
                  </span>
                </label>
              )}

              {step === 1 && (
                <div className="mt-6 space-y-5">
                  <label className="block text-sm font-semibold text-[#37364f]">
                    Tipo de negócio
                    <select
                      value={business}
                      onChange={(event) => setBusiness(event.target.value)}
                      className="mt-2 min-h-13 w-full rounded-2xl border border-[#e8e2e0] bg-[#fffdfc] px-4 text-base outline-none transition focus:border-[#d87965] focus:ring-4 focus:ring-[#d87965]/10"
                    >
                      <option value="barbearia">Barbearia</option>
                      <option value="cabeleireiro">Salão de beleza</option>
                      <option value="cafe">Café ou restaurante</option>
                      <option value="outro">Outro</option>
                    </select>
                  </label>
                  <label className="block text-sm font-semibold text-[#37364f]">
                    Prêmio para quem completar
                    <input
                      required
                      minLength={2}
                      maxLength={120}
                      value={reward}
                      onChange={(event) => setReward(event.target.value)}
                      placeholder="Ex.: Um café por conta da casa"
                      className="mt-2 min-h-13 w-full rounded-2xl border border-[#e8e2e0] bg-[#fffdfc] px-4 text-base font-normal outline-none transition placeholder:text-[#b3afb5] focus:border-[#d87965] focus:ring-4 focus:ring-[#d87965]/10"
                    />
                  </label>
                  <fieldset>
                    <legend className="text-sm font-semibold text-[#37364f]">
                      Quantos carimbos para ganhar?
                    </legend>
                    <div className="mt-2 grid grid-cols-3 gap-2.5">
                      {[5, 8, 10].map((count) => (
                        <label
                          key={count}
                          className={`grid min-h-12 cursor-pointer place-items-center rounded-2xl border text-sm font-bold transition ${required === String(count) ? "border-[#d87965] bg-[#fcf0ec] text-[#a85240] shadow-sm" : "border-[#e8e2e0] text-[#777789] hover:bg-[#fffaf8]"}`}
                        >
                          <input
                            type="radio"
                            name="stamps"
                            value={count}
                            checked={required === String(count)}
                            onChange={(event) => setRequired(event.target.value)}
                            className="sr-only"
                          />
                          {count} carimbos
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <label className="flex items-center justify-between rounded-2xl border border-[#eee8e6] bg-[#fffdfc] px-4 py-3 text-sm font-semibold text-[#37364f]">
                    Cor do cartão
                    <span className="flex items-center gap-2 text-xs font-medium text-[#898797]">
                      {color.toUpperCase()}
                      <input
                        aria-label="Cor do cartão"
                        type="color"
                        value={color}
                        onChange={(event) => setColor(event.target.value)}
                        className="size-9 cursor-pointer rounded-xl border-0 bg-transparent p-0"
                      />
                    </span>
                  </label>
                </div>
              )}

              {step === 2 && (
                <div className="mt-6 space-y-4">
                  <div className="rounded-2xl bg-[#f9f3f1] p-4">
                    <p className="font-semibold text-[#37364f]">{name}</p>
                    <p className="mt-1 text-sm text-[#777789]">
                      {reward} <span className="px-1 text-[#c3a6a0]">·</span> {required} carimbos
                    </p>
                  </div>
                  {!signedIn && (
                    <>
                      <label className="block text-sm font-semibold text-[#37364f]">
                        E-mail
                        <input
                          required
                          type="email"
                          autoComplete="email"
                          value={email}
                          onChange={(event) => setEmail(event.target.value)}
                          className="mt-2 min-h-13 w-full rounded-2xl border border-[#e8e2e0] bg-[#fffdfc] px-4 text-base font-normal outline-none transition focus:border-[#d87965] focus:ring-4 focus:ring-[#d87965]/10"
                        />
                      </label>
                      <label className="block text-sm font-semibold text-[#37364f]">
                        Senha{" "}
                        <span className="font-normal text-[#9693a0]">(mínimo 8 caracteres)</span>
                        <input
                          required
                          type="password"
                          minLength={8}
                          autoComplete="new-password"
                          value={password}
                          onChange={(event) => setPassword(event.target.value)}
                          className="mt-2 min-h-13 w-full rounded-2xl border border-[#e8e2e0] bg-[#fffdfc] px-4 text-base font-normal outline-none transition focus:border-[#d87965] focus:ring-4 focus:ring-[#d87965]/10"
                        />
                      </label>
                    </>
                  )}
                  {signedIn && !checkingAccess && (
                    <p className="rounded-2xl bg-[#f3f0f8] p-4 text-sm text-[#4d496c]">
                      Seu acesso já está conectado. A loja será criada nesta conta.
                    </p>
                  )}
                  <label className="flex items-start gap-3 rounded-2xl border border-[#eee8e6] p-4 text-sm leading-6 text-[#666577]">
                    <input
                      required
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={(event) => setTermsAccepted(event.target.checked)}
                      className="mt-1 size-4 shrink-0 accent-[#d87965]"
                    />
                    <span>
                      Li e aceito os{" "}
                      <Link to="/termos" className="font-semibold text-[#a85240] underline">
                        termos de uso
                      </Link>{" "}
                      e a{" "}
                      <Link to="/privacidade" className="font-semibold text-[#a85240] underline">
                        política de privacidade
                      </Link>
                      .
                    </span>
                  </label>
                  <p className="text-xs leading-5 text-[#898797]">
                    Seu teste grátis dura 7 dias. Nenhuma cobrança é feita nesta etapa.
                  </p>
                </div>
              )}

              {message && (
                <p
                  role="alert"
                  className="mt-5 rounded-2xl bg-[#fff0ec] p-4 text-sm leading-6 text-[#874d41]"
                >
                  {message}
                </p>
              )}
              <div className="mt-7 flex gap-3">
                {step > 0 && (
                  <button
                    type="button"
                    onClick={() => setStep((current) => current - 1)}
                    className="inline-flex min-h-13 items-center justify-center gap-2 rounded-2xl border border-[#e8e2e0] px-4 text-sm font-semibold text-[#625f72] transition hover:bg-[#fbf8f6]"
                  >
                    <ArrowLeft aria-hidden="true" className="size-4" />
                    Voltar
                  </button>
                )}
                <button
                  disabled={busy || (step === 2 && checkingAccess)}
                  className="inline-flex min-h-13 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#d87965] px-5 text-sm font-bold text-white shadow-[0_8px_20px_-10px_rgba(184,91,72,0.75)] transition hover:bg-[#c96b58] disabled:cursor-wait disabled:opacity-60"
                >
                  {busy ? "Preparando sua loja…" : step === 2 ? "Criar meu cartão" : "Continuar"}
                  {!busy && <ArrowRight aria-hidden="true" className="size-4" />}
                </button>
              </div>
            </form>
          </section>
        </div>

        <p className="relative mt-5 text-center text-sm text-[#898797]">
          Já tem uma loja?{" "}
          <Link to="/entrar" className="font-semibold text-[#a85240] underline underline-offset-4">
            Entrar na minha conta
          </Link>
        </p>
      </div>
    </main>
  );
}
