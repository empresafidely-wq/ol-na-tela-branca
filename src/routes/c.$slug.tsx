import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { BrandMark } from "@/components/brand-mark";
import { useServerFn } from "@tanstack/react-start";
import {
  getCustomerCard,
  getPublicStore,
  registerCustomer,
  requestCustomerRecovery,
} from "@/lib/customer.server";
import { normalizeCustomerPhone } from "@/lib/customer-phone";

export const Route = createFileRoute("/c/$slug")({
  loader: async ({ params }) => {
    const [publicCard, currentCard] = await Promise.all([
      getPublicStore({ data: { slug: params.slug } }),
      getCustomerCard({ data: { slug: params.slug } }),
    ]);
    return { ...publicCard, customerCard: currentCard.card };
  },
  component: CustomerEntryPage,
});

function CustomerEntryPage() {
  const { slug } = Route.useParams();
  const { configured, store, customerCard } = Route.useLoaderData() as {
    configured: boolean;
    store: {
      store_name: string;
      store_slug: string;
      brand_color: string;
      logo_url: string | null;
      reward_name: string;
      stamps_required: number;
    } | null;
    customerCard: unknown;
  };
  const navigate = useNavigate();
  const loadCustomerCard = useServerFn(getCustomerCard);
  const register = useServerFn(registerCustomer);
  const recover = useServerFn(requestCustomerRecovery);
  const [mode, setMode] = useState<"home" | "create" | "recover">("home");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [promotionsAccepted, setPromotionsAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [code, setCode] = useState("");
  const [recoveryPending, setRecoveryPending] = useState(false);

  useEffect(() => {
    if (!customerCard) return;
    void navigate({ to: "/cartao/$slug", params: { slug }, replace: true });
  }, [customerCard, navigate, slug]);

  useEffect(() => {
    if (!recoveryPending) return;
    let active = true;
    const checkApproval = async () => {
      try {
        const result = await loadCustomerCard({ data: { slug } });
        if (!active || !result.card) return;
        setRecoveryPending(false);
        window.sessionStorage.removeItem(`carimbou:recovery-pending:${slug}`);
        setNotice("A loja liberou seu cartão. Abrindo agora…");
        await navigate({ to: "/cartao/$slug", params: { slug }, replace: true });
      } catch {
        // The request may still be waiting for the store; the next check retries.
      }
    };
    void checkApproval();
    const timer = window.setInterval(() => void checkApproval(), 2000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void checkApproval();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [loadCustomerCard, navigate, recoveryPending, slug]);

  async function createCard(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!privacyAccepted) return;
    try {
      normalizeCustomerPhone(phone);
    } catch {
      setNotice(
        "Confira o WhatsApp: digite DDD + número com 10 ou 11 algarismos, por exemplo (19) 99999-9999.",
      );
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const result = await register({
        data: {
          slug,
          fullName,
          phone,
          privacyAccepted: true,
          promotionsAccepted,
        },
      });
      if (!result.configured)
        setNotice(
          "Cadastro temporariamente indisponível. A loja precisa concluir a configuração segura do servidor.",
        );
      else if (result.status === "existing")
        setNotice(
          "Este WhatsApp já tem cartão nesta loja. Use “Já tenho cartão” ou peça ajuda no balcão.",
        );
      else if (result.status === "error") setNotice(result.message);
      else await navigate({ to: "/cartao/$slug", params: { slug } });
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (message === "Digite o WhatsApp com DDD." || message.startsWith("Muitas tentativas.")) {
        setNotice(message);
      } else {
        setNotice(
          "Não foi possível conectar ao servidor da loja. Tente novamente em instantes. Se continuar, a loja precisa revisar a configuração do Supabase.",
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function askForRecovery(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const result = await recover({ data: { slug, phone } });
      if (!result.configured)
        setNotice(
          "A recuperação está indisponível até concluir a configuração segura do servidor.",
        );
      else if (!result.sent && result.reason === "rate-limited")
        setNotice(
          "Muitas tentativas de recuperação. Aguarde alguns minutos antes de tentar novamente.",
        );
      else if (!result.sent)
        setNotice(
          "Não foi possível registrar o pedido no momento. Confira a conexão e tente novamente.",
        );
      else {
        setCode(result.code);
        window.sessionStorage.setItem(`carimbou:recovery-pending:${slug}`, "true");
        setRecoveryPending(true);
        setNotice(
          "Pedido enviado. Informe o número ao atendente. Esta tela abrirá seu cartão automaticamente quando a loja liberar o acesso.",
        );
      }
    } catch {
      setNotice("Não foi possível enviar agora. Aguarde um pouco e tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f7f8fc] px-4 py-8 text-[#111a38]">
      <section className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <Link to="/" className="text-xl font-extrabold text-[#14255c]">
          <BrandMark />
        </Link>
        {customerCard ? (
          <p role="status" className="mt-6 rounded-2xl bg-[#eef1fb] p-4 text-[#14255c]">
            Abrindo seu cartão…
          </p>
        ) : recoveryPending ? (
          <div
            role="status"
            aria-live="polite"
            className="mt-6 rounded-2xl bg-[#eef1fb] p-4 text-[#14255c]"
          >
            <p className="font-bold">Pedido enviado à loja</p>
            <p className="mt-1 text-sm">
              Esta tela está aguardando a liberação. Assim que o estabelecimento aprovar, seu cartão
              abrirá automaticamente.
            </p>
            {code && <p className="mt-3 text-center text-3xl font-black tracking-[.3em]">{code}</p>}
          </div>
        ) : !configured ? (
          <p role="status" className="mt-6 rounded-2xl bg-amber-50 p-4 text-amber-950">
            O cartão está temporariamente indisponível. A loja precisa configurar o Supabase no
            servidor.
          </p>
        ) : !store ? (
          <div className="mt-6">
            <h1 className="text-2xl font-bold">Loja não encontrada</h1>
            <p className="mt-2 text-slate-600">
              Confira o QR Code ou peça o endereço atualizado à loja.
            </p>
          </div>
        ) : (
          <>
            <div className="mt-7 flex items-center gap-3">
              {store.logo_url ? (
                <img
                  src={store.logo_url}
                  alt={`Logo de ${store.store_name}`}
                  className="size-14 rounded-2xl border border-slate-200 object-cover"
                />
              ) : (
                <span
                  className="grid size-14 place-items-center rounded-2xl text-lg font-extrabold text-white"
                  style={{ backgroundColor: store.brand_color }}
                >
                  {store.store_name.slice(0, 1).toUpperCase()}
                </span>
              )}
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Cartão fidelidade
                </p>
                <h1 className="text-3xl font-extrabold text-[#14255c]">{store.store_name}</h1>
              </div>
            </div>
            <p className="mt-3 text-slate-600">
              Ganhe {store.stamps_required} carimbos e resgate: <strong>{store.reward_name}</strong>
              .
            </p>
            {mode === "home" && (
              <div className="mt-7 grid gap-3">
                <button
                  onClick={() => setMode("create")}
                  className="min-h-12 rounded-xl bg-[#ff5c26] px-5 font-bold text-white"
                >
                  Criar meu cartão
                </button>
                <button
                  onClick={() => setMode("recover")}
                  className="min-h-12 rounded-xl border border-slate-300 px-5 font-bold text-[#14255c]"
                >
                  Já tenho cartão
                </button>
              </div>
            )}
            {mode === "create" && (
              <form onSubmit={createCard} className="mt-6 space-y-4">
                <label className="block text-sm font-semibold">
                  Seu nome
                  <input
                    required
                    minLength={2}
                    maxLength={120}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4 text-base"
                  />
                </label>
                <label className="block text-sm font-semibold">
                  WhatsApp com DDD
                  <input
                    required
                    type="tel"
                    autoComplete="tel"
                    inputMode="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="(11) 99999-9999"
                    className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4 text-base"
                  />
                  <span className="mt-1 block text-xs font-normal text-slate-600">
                    Use o DDD e o número do WhatsApp. Exemplo: (19) 99999-9999.
                  </span>
                </label>
                <label className="flex items-start gap-3 text-sm leading-6">
                  <input
                    required
                    type="checkbox"
                    checked={privacyAccepted}
                    onChange={(e) => setPrivacyAccepted(e.target.checked)}
                    className="mt-1 size-5"
                  />
                  <span>
                    Li e aceito a{" "}
                    <Link to="/privacidade" className="font-semibold underline">
                      política de privacidade
                    </Link>
                    .
                  </span>
                </label>
                <label className="flex items-start gap-3 text-sm leading-6">
                  <input
                    type="checkbox"
                    checked={promotionsAccepted}
                    onChange={(e) => setPromotionsAccepted(e.target.checked)}
                    className="mt-1 size-5"
                  />
                  <span>Quero receber ofertas da loja pelo WhatsApp (opcional).</span>
                </label>
                <div className="grid gap-2">
                  <button
                    disabled={busy || !privacyAccepted}
                    className="min-h-12 rounded-xl bg-[#14255c] px-5 font-bold text-white disabled:opacity-50"
                  >
                    {busy ? "Criando seu cartão…" : "Criar meu cartão"}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setMode("home")}
                  className="min-h-11 w-full font-semibold text-[#14255c]"
                >
                  Voltar
                </button>
              </form>
            )}
            {mode === "recover" && (
              <form onSubmit={askForRecovery} className="mt-6 space-y-4">
                <label className="block text-sm font-semibold">
                  WhatsApp com DDD
                  <input
                    required
                    type="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4 text-base"
                  />
                </label>
                <button
                  disabled={busy}
                  className="min-h-12 w-full rounded-xl bg-[#14255c] px-5 font-bold text-white disabled:opacity-50"
                >
                  {busy ? "Enviando…" : "Pedir liberação no balcão"}
                </button>
                {code && (
                  <p className="rounded-2xl bg-[#eef1fb] p-4 text-center text-4xl font-black tracking-[.3em] text-[#14255c]">
                    {code}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => setMode("home")}
                  className="min-h-11 w-full font-semibold text-[#14255c]"
                >
                  Voltar
                </button>
              </form>
            )}
            {notice && (
              <p
                role="status"
                className="mt-4 rounded-xl bg-[#eef1fb] p-3 text-sm leading-6 text-[#14255c]"
              >
                {notice}
              </p>
            )}
          </>
        )}
      </section>
    </main>
  );
}
