import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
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
    <main className="min-h-screen bg-[#f7f8fc] px-5 py-8 text-[#111a38]">
      <div className="mx-auto max-w-xl">
        <Link to="/" className="text-xl font-extrabold text-[#14255c]">
          Carimbou<span className="text-[#ff5c26]">.</span>
        </Link>
        <p className="mt-7 text-sm font-bold uppercase tracking-wide text-[#ff5c26]">Só 3 passos</p>
        <h1 className="mt-2 text-3xl font-extrabold text-[#14255c] sm:text-4xl">
          Crie seu cartão fidelidade
        </h1>
        <p className="mt-2 text-slate-600">Monte o programa e ative sua loja agora.</p>
        <div className="mt-6 h-2 overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-[#ff5c26] transition-all"
            style={{ width: `${((step + 1) / 3) * 100}%` }}
          />
        </div>
        <p className="mt-3 text-sm font-semibold text-slate-500">Passo {step + 1} de 3</p>
        <form
          onSubmit={
            step === 2
              ? activate
              : (event) => {
                  event.preventDefault();
                  setStep((current) => Math.min(current + 1, 2));
                }
          }
          className="mt-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9"
        >
          {step === 0 && (
            <>
              <h1 className="text-3xl font-bold text-[#14255c]">Qual é o nome do seu negócio?</h1>
              <p className="mt-2 text-slate-600">Ele vai aparecer no cartão dos seus clientes.</p>
              <label className="mt-7 block text-sm font-semibold">
                Nome da loja
                <input
                  autoFocus
                  required
                  minLength={2}
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Barbearia Central"
                  className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4 text-base"
                />
              </label>
            </>
          )}
          {step === 1 && (
            <>
              <h2 className="text-3xl font-bold text-[#14255c]">Monte seu cartão</h2>
              <p className="mt-2 text-slate-600">Escolha o prêmio e a meta para seus clientes.</p>
              <label className="mt-7 block text-sm font-semibold">
                Tipo de negócio
                <select
                  value={business}
                  onChange={(e) => setBusiness(e.target.value)}
                  className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4 text-base"
                >
                  <option value="barbearia">Barbearia</option>
                  <option value="cabeleireiro">Salão de beleza</option>
                  <option value="cafe">Café ou restaurante</option>
                  <option value="outro">Outro</option>
                </select>
              </label>
              <label className="mt-5 block text-sm font-semibold">
                Prêmio
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  value={reward}
                  onChange={(e) => setReward(e.target.value)}
                  placeholder="Ex.: Um corte grátis"
                  className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4 text-base"
                />
              </label>
              <fieldset className="mt-5">
                <legend className="text-sm font-semibold">Carimbos para ganhar</legend>
                <div className="mt-2 grid grid-cols-3 gap-3">
                  {[5, 8, 10].map((n) => (
                    <label
                      key={n}
                      className={`grid min-h-14 cursor-pointer place-items-center rounded-xl border-2 font-bold ${required === String(n) ? "border-[#14255c] bg-[#eef1fb] text-[#14255c]" : "border-slate-200"}`}
                    >
                      <input
                        type="radio"
                        name="stamps"
                        value={n}
                        checked={required === String(n)}
                        onChange={(e) => setRequired(e.target.value)}
                        className="sr-only"
                      />
                      {n}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="mt-5 block text-sm font-semibold">
                Cor do cartão
                <div className="mt-2 flex min-h-12 items-center gap-3 rounded-xl border border-slate-300 px-3">
                  <input
                    aria-label="Cor do cartão"
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="size-9 border-0 bg-transparent"
                  />
                  <span>{color}</span>
                </div>
              </label>
              <div className="mt-6 rounded-2xl p-5 text-white" style={{ backgroundColor: color }}>
                <p className="text-xs font-bold tracking-widest">CARTÃO FIDELIDADE</p>
                <p className="font-bold">{name || "Sua loja"}</p>
                <div className="my-4 flex flex-wrap gap-2">
                  {Array.from({ length: Number(required) }, (_, index) => (
                    <span
                      key={index}
                      className="grid size-8 place-items-center rounded-full border border-white/60 text-xs"
                    >
                      {index + 1}
                    </span>
                  ))}
                </div>
                <p className="text-sm">Ganhe {reward || "seu prêmio"}</p>
              </div>
            </>
          )}
          {step === 2 && (
            <>
              <h2 className="text-3xl font-bold text-[#14255c]">Ative sua loja</h2>
              <p className="mt-2 text-slate-600">Crie seu acesso e abra o painel em seguida.</p>
              <div className="mt-6 rounded-2xl p-5 text-white" style={{ backgroundColor: color }}>
                <p className="font-bold">{name}</p>
                <p className="mt-2 text-sm">
                  Prêmio: {reward} · {required} carimbos
                </p>
              </div>
              {!signedIn && (
                <>
                  <label className="mt-6 block text-sm font-semibold">
                    E-mail
                    <input
                      required
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4 text-base"
                    />
                  </label>
                  <label className="mt-4 block text-sm font-semibold">
                    Senha (mínimo 8 caracteres)
                    <input
                      required
                      type="password"
                      minLength={8}
                      autoComplete="new-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4 text-base"
                    />
                  </label>
                </>
              )}
              {signedIn && !checkingAccess && (
                <p className="mt-5 rounded-xl bg-[#eef1fb] p-3 text-sm text-[#14255c]">
                  Seu acesso está conectado. Ao ativar, a loja será criada nesta conta.
                </p>
              )}
              <label className="mt-6 flex items-start gap-3 text-sm leading-6">
                <input
                  required
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(event) => setTermsAccepted(event.target.checked)}
                  className="mt-1 size-5 accent-[#14255c]"
                />
                Li e aceito os termos de uso e a política de privacidade.
              </label>
              <p className="mt-4 text-sm text-slate-500">
                O teste grátis fica ativo por 7 dias. Não há cobrança nesta etapa.
              </p>
            </>
          )}
          {message && (
            <p
              role="alert"
              className="mt-5 rounded-xl bg-[#fff0ea] p-3 text-sm leading-6 text-[#7f2a0d]"
            >
              {message}
            </p>
          )}
          <div className="mt-8 flex gap-3">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((current) => current - 1)}
                className="min-h-12 rounded-xl border border-slate-300 px-5 font-bold text-[#14255c]"
              >
                Voltar
              </button>
            )}
            <button
              disabled={busy || (step === 2 && checkingAccess)}
              className="min-h-12 flex-1 rounded-xl bg-[#ff5c26] px-5 font-bold text-white disabled:opacity-60"
            >
              {busy ? "Ativando…" : step === 2 ? "Criar acesso e ativar" : "Continuar"}
            </button>
          </div>
        </form>
        <p className="mt-5 text-center text-sm text-slate-600">
          Já tem uma loja?{" "}
          <Link to="/entrar" className="font-bold text-[#14255c] underline">
            Entrar
          </Link>
        </p>
      </div>
    </main>
  );
}
