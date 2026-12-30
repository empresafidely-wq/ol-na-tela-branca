import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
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
  const value = currentCard as null | {
    store: { name: string; slug: string; brand_color: string };
    customer_name: string;
    qr_code: string;
    reward_name: string;
    stamps_required: number;
    stamp_balance: number;
    reward_ready: boolean;
    redeemed: boolean;
  };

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
    const timer = window.setInterval(() => void refreshCard(), 4000);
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
        setNotice(
          "Check-in enviado. Esta tela vai atualizar assim que a loja confirmar o carimbo.",
        );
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
        const message = `Guarde o link do seu cartão Carimbou: ${url}`;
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
          Carimbou<span className="text-[#ff5c26">.</span>
        </Link>
        {!configured ? (
          <p role="status" className="mt-6 rounded-2xl bg-amber-50 p-4 text-amber-950">
            A visualização do cartão está temporariamente indisponível.
          </p>
        ) : !value ? (
          <div className="mt-7">
            <h1 className="text-2xl font-bold text-[#14255c]">
              Não encontramos este cartão neste aparelho
            </h1>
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
          </div>
        ) : (
          <>
            <div
              className="mt-7 rounded-3xl p-6 text-white"
              style={{ backgroundColor: value.store.brand_color }}
            >
              <p className="text-sm font-semibold text-white/75">CARTÃO FIDELIDADE</p>
              <h1 className="mt-2 text-2xl font-extrabold">{value.store.name}</h1>
              <p className="mt-5 font-semibold">{value.reward_name}</p>
              <div
                className="mt-4 grid grid-cols-5 gap-2"
                aria-label={`${value.stamp_balance} de ${value.stamps_required} carimbos`}
              >
                {Array.from({ length: value.stamps_required }, (_, index) => (
                  <span
                    key={index}
                    className={`grid aspect-square place-items-center rounded-xl border border-white/25 text-xl font-bold ${index < value.stamp_balance ? "bg-[#ff5c26]" : "bg-white/10"}`}
                  >
                    {index < value.stamp_balance ? "✓" : index + 1}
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
              <button
                disabled={busy}
                onClick={() => void askForStamp()}
                className="mt-4 min-h-12 w-full rounded-xl bg-[#ff5c26] px-5 font-bold text-white disabled:opacity-50"
              >
                {busy ? "Enviando check-in…" : "Fazer check-in e pedir carimbo"}
              </button>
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
