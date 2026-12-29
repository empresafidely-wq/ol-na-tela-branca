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
    return { ...emptyDraft, ...draft, step: Math.max(0, Math.min(Number(draft.step) || 0, 3)) };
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
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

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
      data: { user },
      error: authError,
    } = await appSupabase.auth.getUser();
    if (authError || !user) {
      setBusy(false);
      setMessage(
        "Entre com seu e-mail. Seus dados ficam guardados neste navegador e você volta para concluir.",
      );
      return;
    }
    const { error } = await appSupabase.rpc("create_store", {
      p_name: name.trim(),
      p_slug: slugify(name),
      p_business_type: business,
      p_reward_name: reward.trim(),
      p_stamps_required: Number(required),
      p_brand_color: color,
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
        <div className="mt-7 h-2 overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-[#ff5c26] transition-all"
            style={{ width: `${(step + 1) * 25}%` }}
          />
        </div>
        <p className="mt-3 text-sm font-semibold text-slate-500">Passo {step + 1} de 4</p>
        <form
          onSubmit={
            step === 3
              ? activate
              : (event) => {
                  event.preventDefault();
                  setStep((current) => Math.min(current + 1, 3));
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
              <h1 className="text-3xl font-bold text-[#14255c]">Personalize a loja</h1>
              <p className="mt-2 text-slate-600">Você pode mudar isso depois.</p>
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
            </>
          )}
          {step === 2 && (
            <>
              <h1 className="text-3xl font-bold text-[#14255c]">Qual prêmio seu cliente ganha?</h1>
              <p className="mt-2 text-slate-600">Defina a meta para completar o cartão.</p>
              <label className="mt-7 block text-sm font-semibold">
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
              <div className="mt-6 rounded-2xl p-5 text-white" style={{ backgroundColor: color }}>
                <p className="font-bold">{name || "Sua loja"}</p>
                <p className="mt-2 text-sm">
                  {reward || "Seu prêmio"} · {required} carimbos
                </p>
              </div>
            </>
          )}
          {step === 3 && (
            <>
              <h1 className="text-3xl font-bold text-[#14255c]">Seu cartão está pronto</h1>
              <p className="mt-2 text-slate-600">
                Entre com seu e-mail para ativar a loja e abrir o painel.
              </p>
              <div className="mt-6 rounded-2xl p-5 text-white" style={{ backgroundColor: color }}>
                <p className="font-bold">{name}</p>
                <p className="mt-2 text-sm">
                  Prêmio: {reward} · {required} carimbos
                </p>
              </div>
              <label className="mt-6 flex items-start gap-3 text-sm leading-6">
                <input required type="checkbox" className="mt-1 size-5 accent-[#14255c]" />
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
              {message.includes("Entre com seu e-mail") && (
                <Link to="/entrar" className="ml-1 font-bold underline">
                  Entrar agora
                </Link>
              )}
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
              disabled={busy}
              className="min-h-12 flex-1 rounded-xl bg-[#ff5c26] px-5 font-bold text-white disabled:opacity-60"
            >
              {busy ? "Ativando…" : step === 3 ? "Ativar meu cartão" : "Continuar"}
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
