import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { appSupabase, errorMessage } from "@/lib/supabase-app";

export const Route = createFileRoute("/entrar")({ component: SignInPage });

function SignInPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function accessAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");

    const normalizedEmail = email.trim().toLowerCase();
    const result = creating
      ? await appSupabase.auth.signUp({ email: normalizedEmail, password })
      : await appSupabase.auth.signInWithPassword({ email: normalizedEmail, password });

    setBusy(false);
    if (result.error) {
      setMessage(
        creating && /already registered|already exists/i.test(result.error.message)
          ? "Este e-mail já tem acesso. Entre com sua senha ou use outro e-mail."
          : errorMessage(result.error),
      );
      return;
    }

    if (creating && !result.data.session) {
      setMessage(
        "O Supabase ainda exige confirmação por e-mail. Desative a confirmação de e-mail nas configurações de autenticação para liberar o acesso sem mensagem.",
      );
      return;
    }

    const hasStoreDraft = window.sessionStorage.getItem("carimbou.store-draft.v2") !== null;
    await navigate({ href: hasStoreDraft ? "/criar" : "/painel" });
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f7f8fc] px-5 py-10 text-[#111a38]">
      <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <Link to="/" className="text-xl font-extrabold text-[#14255c]">
          <BrandMark />
        </Link>
        <h1 className="mt-7 text-3xl font-bold text-[#14255c]">
          {creating ? "Criar seu acesso" : "Entrar na sua loja"}
        </h1>
        <p className="mt-2 text-slate-600">
          Use seu e-mail e uma senha. O acesso não depende de receber código ou mensagem.
        </p>
        <form className="mt-7 space-y-4" onSubmit={accessAccount}>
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
          <label className="block text-sm font-semibold">
            Senha
            <span className="relative mt-2 block">
              <input
                required
                type={showPassword ? "text" : "password"}
                autoComplete={creating ? "new-password" : "current-password"}
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-slate-300 px-4 pr-12 text-base"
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
            className="min-h-12 w-full rounded-xl bg-[#14255c] px-5 font-bold text-white disabled:opacity-60"
          >
            {busy ? "Aguarde…" : creating ? "Criar acesso" : "Entrar"}
          </button>
        </form>
        {message && (
          <p role="status" className="mt-4 rounded-xl bg-[#eef1fb] p-3 text-sm leading-6">
            {message}
          </p>
        )}
        <button
          type="button"
          onClick={() => {
            setCreating((value) => !value);
            setMessage("");
          }}
          className="mt-5 w-full text-left text-sm font-semibold text-[#14255c] underline"
        >
          {creating ? "Já tenho acesso. Entrar" : "Primeira vez? Criar meu acesso"}
        </button>
        <p className="mt-4 text-sm text-slate-600">
          Ainda não criou sua loja?{" "}
          <Link to="/criar" className="font-bold text-[#14255c] underline">
            Comece por aqui
          </Link>
        </p>
      </section>
    </main>
  );
}
