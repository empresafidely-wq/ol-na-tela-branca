import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { appSupabase, errorMessage } from "@/lib/supabase-app";

export const Route = createFileRoute("/entrar")({ component: SignInPage });

function SignInPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function sendCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const { error } = await appSupabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { shouldCreateUser: true },
    });
    setBusy(false);
    if (error) {
      setMessage(errorMessage(error));
      return;
    }
    setSent(true);
    setMessage("Enviamos um código para seu e-mail. Confira também o spam.");
  }

  async function verifyCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const { error } = await appSupabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: code.trim(),
      type: "email",
    });
    setBusy(false);
    if (error) {
      setMessage("Código inválido ou expirado. Confira o e-mail e tente novamente.");
      return;
    }
    const hasStoreDraft = window.sessionStorage.getItem("carimbou.store-draft.v1") !== null;
    await navigate({ href: hasStoreDraft ? "/criar" : "/painel" });
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f7f8fc] px-5 py-10 text-[#111a38]">
      <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <Link to="/" className="text-xl font-extrabold text-[#14255c]">
          Carimbou<span className="text-[#ff5c26]">.</span>
        </Link>
        <h1 className="mt-7 text-3xl font-bold text-[#14255c]">Entrar na sua loja</h1>
        <p className="mt-2 text-slate-600">
          Use seu e-mail. Você recebe um código, sem precisar de senha.
        </p>
        {!sent ? (
          <form className="mt-7 space-y-4" onSubmit={sendCode}>
            <label className="block text-sm font-semibold">
              E-mail
              <input
                required
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4 text-base"
              />
            </label>
            <button
              disabled={busy}
              className="min-h-12 w-full rounded-xl bg-[#14255c] px-5 font-bold text-white disabled:opacity-60"
            >
              {busy ? "Enviando…" : "Enviar código"}
            </button>
          </form>
        ) : (
          <form className="mt-7 space-y-4" onSubmit={verifyCode}>
            <label className="block text-sm font-semibold">
              Código enviado para {email}
              <input
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4 text-base"
              />
            </label>
            <button
              disabled={busy}
              className="min-h-12 w-full rounded-xl bg-[#14255c] px-5 font-bold text-white disabled:opacity-60"
            >
              {busy ? "Conferindo…" : "Confirmar e entrar"}
            </button>
            <button
              type="button"
              onClick={() => {
                setSent(false);
                setCode("");
                setMessage("");
              }}
              className="min-h-11 w-full font-semibold text-[#14255c]"
            >
              Usar outro e-mail
            </button>
          </form>
        )}
        {message && (
          <p role="status" className="mt-4 rounded-xl bg-[#eef1fb] p-3 text-sm leading-6">
            {message}
          </p>
        )}
        <p className="mt-6 text-sm text-slate-600">
          Ainda não criou sua loja?{" "}
          <Link to="/criar" className="font-bold text-[#14255c] underline">
            Comece por aqui
          </Link>
        </p>
      </section>
    </main>
  );
}
