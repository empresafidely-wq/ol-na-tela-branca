import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Gift, Star } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { useServerFn } from "@tanstack/react-start";
import {
  createCustomerPersonalLink,
  getCustomerCard,
  requestCustomerStamp,
} from "@/lib/customer.server";

export const Route = createFileRoute("/cartao/$slug")({
  loader: ({ params }) => getCustomerCard({ data: { slug: params.slug } }),
  component: CustomerCardPage,
});

function CustomerCardPage() {
  const { slug } = Route.useParams();
  const { configured, card } = Route.useLoaderData();
  const loadCard = useServerFn(getCustomerCard);
  const requestStamp = useServerFn(requestCustomerStamp);
  const createPersonalLink = useServerFn(createCustomerPersonalLink);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [currentCard, setCurrentCard] = useState(card);
  const [awaitingStamp, setAwaitingStamp] = useState<number | null>(null);
  const [awaitingRecoveryAccess, setAwaitingRecoveryAccess] = useState(false);
  const value = currentCard as null | {
    store: { name: string; slug: string; brand_color: string; logo_url?: string | null };
    customer_name: string;
    qr_code: string;
    reward_name: string;
    stamps_required: number;
    stamp_balance: number;
    reward_ready: boolean;
    redeemed: boolean;
  };

  useEffect(() => {
    if (currentCard) return;
    const recoveryKey = `carimbou:recovery-pending:${slug}`;
    if (window.sessionStorage.getItem(recoveryKey) !== "true") return;
    setAwaitingRecoveryAccess(true);
    let active = true;
    const refreshAfterApproval = async () => {
      try {
        const result = await loadCard({ data: { slug } });
        if (!active || !result.card) return;
        setCurrentCard(result.card);
        setAwaitingRecoveryAccess(false);
        window.sessionStorage.removeItem(recoveryKey);
        setNotice("A loja liberou seu acesso. Seu cartão está atualizado.");
      } catch {
        // Keep waiting; retry on the interval and when the customer returns to this tab.
      }
    };
    void refreshAfterApproval();
    const timer = window.setInterval(() => void refreshAfterApproval(), 2000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshAfterApproval();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [currentCard, loadCard, slug]);

  useEffect(() => {
    if (awaitingStamp === null) return;
    let active = true;
    const refreshCard = async () => {
      try {
        const result = await loadCard({ data: { slug } });
        if (!active || !result.card) return;
        const updated = result.card as typeof value;
        setCurrentCard(updated);
        if (updated && (updated.stamp_balance > awaitingStamp || updated.reward_ready)) {
          setNotice("Carimbo confirmado! Seu cartão já foi atualizado.");
          setAwaitingStamp(null);
        }
      } catch {
        // Keep the waiting state; the next poll or app resume will retry.
      }
    };
    void refreshCard();
    const timer = window.setInterval(() => void refreshCard(), 2000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshCard();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [awaitingStamp, loadCard, slug]);

  async function askForStamp() {
    setBusy(true);
    setNotice("");
    try {
      const result = await requestStamp({ data: { slug } });
      if (!result.configured) {
        setNotice("Pedir carimbo está indisponível até a loja configurar o servidor.");
      } else if (result.error) {
        setNotice(result.error);
      } else {
        setAwaitingStamp(value?.stamp_balance ?? 0);
        setNotice("");
      }
    } catch {
      setNotice("Não foi possível enviar o pedido. Confira a internet e tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  async function saveInWhatsApp() {
    setBusy(true);
    setNotice("");
    try {
      const result = await createPersonalLink({ data: { slug } });
      if (!result.configured) {
        setNotice(
          "Guardar o cartão no WhatsApp está indisponível até a loja configurar o servidor.",
        );
      } else if (!result.token || !result.phone) {
        setNotice("Este aparelho perdeu o acesso. Peça à loja para liberar o cartão novamente.");
      } else {
        const url = `${window.location.origin}/acesso/${result.token}`;
        const message = `Guarde o link do seu cartão Fidely: ${url}`;
        window.location.assign(
          `https://wa.me/${result.phone.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`,
        );
      }
    } catch {
      setNotice("Não foi possível preparar o link. Tente novamente ou fale com a loja.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f7f8fc] px-4 py-8 text-[#111a38]">
      <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <Link to="/" className="text-xl font-extrabold text-[#14255c]">
          <BrandMark />
        </Link>
        {!configured ? (
          <p role="status" className="mt-6 rounded-2xl bg-amber-50 p-4 text-amber-950">
            A visualização do cartão está temporariamente indisponível.
          </p>
        ) : !value ? (
          <div className="mt-7">
            <h1 className="text-2xl font-bold text-[#14255c]">
              {awaitingRecoveryAccess
                ? "Aguardando a liberação da loja"
                : "Não encontramos este cartão neste aparelho"}
            </h1>
            {awaitingRecoveryAccess ? (
              <p role="status" aria-live="polite" className="mt-2 text-slate-600">
                Seu pedido está com o estabelecimento. Assim que aprovarem, o cartão aparece aqui
                automaticamente. Mantenha esta página aberta.
              </p>
            ) : (
              <>
                <p className="mt-2 text-slate-600">
                  Recupere o acesso com a loja. Seus carimbos continuam guardados.
                </p>
                <Link
                  to="/c/$slug"
                  params={{ slug }}
                  className="mt-5 inline-flex min-h-12 items-center rounded-xl bg-[#14255c] px-5 font-bold text-white"
                >
                  Abrir a loja
                </Link>
              </>
            )}
          </div>
        ) : (
          <>
            <div
              className="mt-7 rounded-3xl border border-white/25 p-6 text-white shadow-[0_24px_42px_-18px_rgba(14,26,56,0.55),inset_0_1px_0_rgba(255,255,255,0.32)] [transform:perspective(1100px)_rotateX(2deg)]"
              style={{ backgroundColor: value.store.brand_color }}
            >
              <div className="flex items-center gap-3">
                {value.store.logo_url ? (
                  <img
                    src={value.store.logo_url}
                    alt={`Logo de ${value.store.name}`}
                    className="size-12 rounded-2xl border border-white/25 bg-white object-cover"
                  />
                ) : (
                  <span className="grid size-12 place-items-center rounded-2xl border border-white/20 bg-white/15 text-lg font-extrabold text-white">
                    {value.store.name.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div>
                  <p className="text-xs font-semibold tracking-wide text-white/75">
                    CARTÃO FIDELIDADE
                  </p>
                  <h1 className="mt-1 text-2xl font-extrabold">{value.store.name}</h1>
                </div>
              </div>
              <p className="mt-5 font-semibold">{value.reward_name}</p>
              <div
                className="mt-4 grid grid-cols-5 gap-2"
                aria-label={`${value.stamp_balance} de ${value.stamps_required} carimbos`}
              >
                {Array.from({ length: value.stamps_required }, (_, index) => (
                  <span
                    key={index}
                    className={`grid aspect-square place-items-center rounded-xl border border-white/20 transition-transform hover:-translate-y-1 ${index < value.stamp_balance ? "-translate-y-0.5 bg-gradient-to-b from-[#ffe98c] via-[#ffd44f] to-[#efad12] text-[#fff9d6] shadow-[0_9px_15px_-5px_rgba(8,22,48,0.55)]" : "bg-white/10 text-white/35 shadow-[0_6px_11px_-6px_rgba(0,0,0,0.6)]"}`}
                  >
                    {index === value.stamps_required - 1 ? (
                      <Gift
                        aria-hidden="true"
                        className="size-7 drop-shadow-[0_3px_3px_rgba(0,0,0,0.35)]"
                      />
                    ) : (
                      <Star
                        aria-hidden="true"
                        className="size-7 fill-current drop-shadow-[0_3px_3px_rgba(0,0,0,0.3)]"
                      />
                    )}
                  </span>
                ))}
              </div>
              <p className="mt-4 text-sm">
                {value.stamp_balance} de {value.stamps_required} carimbos
              </p>
            </div>
            <h2 className="mt-5 text-xl font-bold text-[#14255c]">
              Olá, {value.customer_name.split(" ")[0]}
            </h2>
            {value.reward_ready ? (
              <p className="mt-2 rounded-xl bg-[#fff0ea] p-3 font-semibold text-[#7f2a0d]">
                Seu prêmio está pronto. Mostre este cartão no balcão.
              </p>
            ) : (
              <section
                aria-labelledby="request-stamp-title"
                className="mt-5 rounded-2xl border-2 border-[#ff5c26]/25 bg-[#fff7f3] p-4"
              >
                <h3 id="request-stamp-title" className="text-lg font-extrabold text-[#14255c]">
                  Veio à loja hoje?
                </h3>
                <p className="mt-1 text-sm leading-5 text-slate-700">
                  Peça seu carimbo aqui. A equipe confirma no balcão e seu cartão atualiza sozinho.
                </p>
                <button
                  disabled={busy || awaitingStamp !== null}
                  onClick={() => void askForStamp()}
                  className="mt-4 min-h-14 w-full rounded-xl bg-[#ff5c26] px-5 text-base font-extrabold text-white shadow-sm transition hover:bg-[#e64b1a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14255c] disabled:cursor-wait disabled:opacity-70"
                >
                  {busy
                    ? "Enviando pedido…"
                    : awaitingStamp !== null
                      ? "Aguardando aprovação da loja…"
                      : "Pedir meu carimbo agora"}
                </button>
                {awaitingStamp !== null && (
                  <p
                    role="status"
                    aria-live="polite"
                    className="mt-3 text-center text-sm font-semibold text-[#14255c]"
                  >
                    Pedido enviado. Deixe esta tela aberta; ela mostrará o carimbo quando a loja
                    aprovar.
                  </p>
                )}
              </section>
            )}
            <div className="mt-5 rounded-xl bg-slate-50 p-4">
              <p className="text-sm text-slate-600">
                Guarde um link pessoal no WhatsApp. Se trocar de celular, a loja pode liberar o
                acesso sem perder seus carimbos.
              </p>
              <button
                disabled={busy}
                onClick={() => void saveInWhatsApp()}
                className="mt-3 min-h-11 rounded-xl border border-slate-300 px-4 text-sm font-bold text-[#14255c] disabled:opacity-50"
              >
                Guardar no WhatsApp
              </button>
              <Link
                to="/privacidade"
                className="mt-3 inline-block text-sm font-semibold text-[#14255c] underline"
              >
                Privacidade
              </Link>
            </div>
          </>
        )}
        {notice && (
          <p
            role="status"
            className="mt-4 rounded-xl bg-[#eef1fb] p-3 text-sm leading-6 text-[#14255c]"
          >
            {notice}
          </p>
        )}
      </section>
    </main>
  );
}
