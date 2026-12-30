import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Gift } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { useServerFn } from "@tanstack/react-start";
import {
  createCustomerPersonalLink,
  getCustomerCard,
  requestCustomerStamp,
} from "@/lib/customer.server";

const segmentIcons: Record<string, string> = {
  cilios: "👁️",
  unhas: "💅",
  salao: "💇",
  estetica: "🌷",
  barbearia: "💈",
  cafe: "☕",
  padaria: "🧁",
  restaurante: "🍔",
  acai: "🍦",
  roupas: "👕",
  costura: "🧵",
  pet: "🐾",
  "lava-rapido": "🚙",
  academia: "🏋️",
  outro: "✨",
};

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
    store: {
      name: string;
      slug: string;
      brand_color: string;
      logo_url?: string | null;
      business_type?: string | null;
    };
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
            <div className="mx-auto mt-7 [perspective:1100px]">
              <div
                className="relative overflow-hidden rounded-[1.8rem] border border-white/30 p-5 text-white shadow-[0_28px_48px_-20px_rgba(0,40,26,0.55),inset_0_1px_0_rgba(255,255,255,0.35)] [transform:perspective(1100px)_rotateX(2deg)] sm:p-6"
                style={{
                  background: `linear-gradient(135deg, ${value.store.brand_color} 0%, color-mix(in srgb, ${value.store.brand_color} 72%, #073d2a) 62%, #064b32 100%)`,
                }}
              >
                <div className="pointer-events-none absolute -right-8 -top-10 size-36 rounded-full border border-white/10 bg-white/5" />
                <div className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/[0.11] to-transparent" />
                <div className="relative flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-white/80 bg-gradient-to-br from-[#fffef4] to-[#f1e8c9] text-2xl shadow-[0_9px_16px_-6px_rgba(0,24,16,0.55)]">
                      {value.store.logo_url ? (
                        <img
                          src={value.store.logo_url}
                          alt={`Logo de ${value.store.name}`}
                          className="size-full object-cover"
                        />
                      ) : (
                        (segmentIcons[value.store.business_type ?? ""] ??
                        value.store.name.slice(0, 1).toUpperCase())
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-lg font-extrabold">{value.store.name}</p>
                      <p className="text-xs text-white/75">Cartão fidelidade</p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-2xl font-extrabold leading-none">
                      {value.stamp_balance}/{value.stamps_required}
                    </p>
                    <p className="mt-1 text-[11px] text-white/75">carimbos</p>
                  </div>
                </div>
                <div
                  className="relative mt-4 grid grid-cols-5 gap-2 rounded-2xl bg-black/15 px-3 py-3 sm:gap-2.5 sm:px-4"
                  aria-label={`${value.stamp_balance} de ${value.stamps_required} carimbos`}
                >
                  {Array.from({ length: value.stamps_required }, (_, index) => (
                    <span
                      key={index}
                      className={`grid aspect-square max-h-12 place-items-center rounded-full ${index < value.stamp_balance ? "-translate-y-1 bg-gradient-to-br from-[#ffe990]/30 to-[#f4b900]/10 text-[#ffd44f] drop-shadow-[0_8px_7px_rgba(0,24,16,0.55)]" : "bg-white/[0.07] text-white/35 drop-shadow-[0_6px_5px_rgba(0,24,16,0.4)]"}`}
                    >
                      {index === value.stamps_required - 1 ? (
                        <Gift
                          aria-hidden="true"
                          className="size-7 drop-shadow-[0_3px_3px_rgba(0,24,16,0.5)]"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="text-2xl leading-none drop-shadow-[0_3px_3px_rgba(0,24,16,0.5)]"
                        >
                          {segmentIcons[value.store.business_type ?? ""] ?? "✨"}
                        </span>
                      )}
                    </span>
                  ))}
                </div>
                <div className="relative mt-3 flex items-end justify-between gap-3 border-t border-white/15 pt-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/65">
                      Prêmio
                    </p>
                    <p className="mt-1 truncate text-sm font-bold sm:text-base">
                      {value.reward_name}
                    </p>
                  </div>
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl border-2 border-white/80 bg-white text-[#14255c] shadow-sm">
                    <Gift aria-hidden="true" className="size-6" />
                  </span>
                </div>
              </div>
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
