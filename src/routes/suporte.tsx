import { createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight, Headset, MessageCircle, PlayCircle } from "lucide-react";
import { PanelFrame, PanelState } from "@/components/panel-nav";
import { useStoreAccess } from "@/hooks/use-store-access";

export const Route = createFileRoute("/suporte")({ component: SupportPage });

function SupportPage() {
  const { store, loading, error } = useStoreAccess();
  const whatsappUrl =
    "https://wa.me/5519989733163?text=Ol%C3%A1%2C%20Neto!%20Preciso%20de%20ajuda%20com%20o%20Fidely.";

  return (
    <PanelFrame
      title="Suporte 24h"
      storeName={store?.name}
      blocked={Boolean(store && !store.entitled)}
      accessStatus={store?.subscription_status}
    >
      <PanelState loading={loading} error={error}>
        {!store ? (
          <p className="mt-6 rounded-2xl bg-white p-5 text-slate-600">
            Nenhuma loja disponível para esta conta.
          </p>
        ) : (
          <>
            <section className="mx-auto mt-7 max-w-3xl overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-[0_24px_70px_-35px_rgba(20,37,92,0.35)]">
              <div className="relative isolate overflow-hidden bg-gradient-to-br from-[#14255c] via-[#1d3d83] to-[#267b71] px-6 py-8 text-white sm:px-10 sm:py-10">
                <div
                  aria-hidden="true"
                  className="absolute -right-16 -top-20 -z-10 size-64 rounded-full border border-white/15"
                />
                <div
                  aria-hidden="true"
                  className="absolute -bottom-36 -left-12 -z-10 size-72 rounded-full border border-white/10"
                />
                <div className="flex items-center gap-3 text-sm font-bold text-white/85">
                  <span className="grid size-10 place-items-center rounded-2xl bg-white/10 ring-1 ring-white/15">
                    <Headset aria-hidden="true" className="size-5" />
                  </span>
                  Fidely · atendimento ao lojista
                </div>
                <h2 className="mt-7 max-w-xl text-3xl font-extrabold leading-tight sm:text-4xl">
                  Estamos aqui para ajudar sua loja.
                </h2>
                <p className="mt-3 max-w-xl text-base leading-7 text-white/80">
                  Fale diretamente com o Neto pelo WhatsApp para tirar dúvidas e receber ajuda com o
                  seu painel.
                </p>
              </div>

              <div className="p-5 sm:p-8">
                <div className="flex flex-col gap-6 rounded-3xl border border-slate-200 bg-[#f8faff] p-5 sm:flex-row sm:items-center sm:p-6">
                  <div className="relative mx-auto shrink-0 sm:mx-0">
                    <img
                      src="/neto-suporte.png"
                      alt="Neto, suporte da Fidely"
                      className="size-24 rounded-full border-4 border-white object-cover shadow-lg sm:size-28"
                    />
                    <span className="absolute bottom-1 right-1 grid size-7 place-items-center rounded-full border-[3px] border-white bg-emerald-500 shadow-md">
                      <span className="relative inline-flex size-3">
                        <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-200 opacity-80" />
                        <span className="relative inline-flex size-3 rounded-full bg-white" />
                      </span>
                    </span>
                  </div>
                  <div className="min-w-0 flex-1 text-center sm:text-left">
                    <p className="text-xl font-extrabold text-[#14255c]">Neto · Suporte Fidely</p>
                    <p className="mt-1 text-sm text-slate-600">
                      Ajuda com seu painel e cartão fidelidade
                    </p>
                    <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-bold text-emerald-800">
                      <span className="relative inline-flex size-2.5">
                        <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex size-2.5 rounded-full bg-emerald-500" />
                      </span>
                      Online · Suporte 24h
                    </div>
                  </div>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#128c53] px-5 py-3 font-bold text-white shadow-lg shadow-emerald-900/15 transition hover:-translate-y-0.5 hover:bg-[#0e7545] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300"
                  >
                    <MessageCircle aria-hidden="true" className="size-5" />
                    Falar no WhatsApp
                    <ArrowUpRight aria-hidden="true" className="size-4" />
                  </a>
                </div>
                <p className="mt-4 text-center text-sm text-slate-500 sm:text-left">
                  WhatsApp:{" "}
                  <a
                    className="font-semibold text-[#14255c] hover:underline"
                    href={whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    (19) 98973-3163
                  </a>
                </p>
              </div>
            </section>

            <section className="mx-auto mt-6 max-w-3xl rounded-[2rem] border border-slate-200 bg-white p-5 shadow-[0_24px_70px_-40px_rgba(20,37,92,0.3)] sm:p-8">
              <div className="mb-5 flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-700">
                  <PlayCircle aria-hidden="true" className="size-6" />
                </span>
                <div>
                  <p className="text-sm font-bold uppercase tracking-[0.12em] text-emerald-700">
                    Primeiro passo
                  </p>
                  <h2 className="mt-1 text-2xl font-extrabold text-[#14255c]">
                    Videoaula de ajuda
                  </h2>
                  <p className="mt-1 text-sm leading-6 text-slate-600">
                    Aprenda a criar o cartão fidelidade da sua loja com este passo a passo.
                  </p>
                </div>
              </div>
              <video
                className="aspect-video w-full overflow-hidden rounded-2xl bg-slate-950 shadow-inner"
                controls
                playsInline
                preload="metadata"
                aria-label="Videoaula: primeiro passo para criar o cartão fidelidade no Fidely"
              >
                <source src="/videoaula-fidely-primeiro-cartao.mp4" type="video/mp4" />
                Seu navegador não consegue reproduzir este vídeo. Tente abrir em outro navegador.
              </video>
            </section>
          </>
        )}
      </PanelState>
    </PanelFrame>
  );
}
