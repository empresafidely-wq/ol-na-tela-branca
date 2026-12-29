import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { QRCodeSVG } from "qrcode.react";
import { appSupabase } from "@/lib/supabase-app";
import { PanelFrame, PanelState } from "@/components/panel-nav";
import { useStoreAccess } from "@/hooks/use-store-access";
import { createMerchantCheckout, getBillingAvailability } from "@/lib/platform.server";

export const Route = createFileRoute("/planos")({ component: PlansPage });
type Subscription = {
  plan_key: string;
  status: string;
  trial_ends_at: string | null;
  current_period_ends_at: string | null;
  cancel_at_period_end: boolean;
  payment_method?: string | null;
};
type PixDetails = {
  qrCode: string;
  expiresAt: string;
  ticketUrl: string | null;
  previousPeriodEnd: string | null;
};

function PlansPage() {
  const { store, loading, error } = useStoreAccess({ allowExpired: true });
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [mercadoPagoEnabled, setMercadoPagoEnabled] = useState(false);
  const [busy, setBusy] = useState<"pix" | "card" | "">("");
  const [pix, setPix] = useState<PixDetails | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!store) return;
    void Promise.all([
      appSupabase
        .from("subscriptions")
        .select(
          "plan_key,status,trial_ends_at,current_period_ends_at,cancel_at_period_end,payment_method",
        )
        .eq("store_id", store.id)
        .maybeSingle(),
      getBillingAvailability(),
    ]).then(([result, config]) => {
      if (result.error)
        setNotice("Não foi possível carregar o plano. Confira se as migrations estão aplicadas.");
      setSubscription((result.data as Subscription | null) ?? null);
      setMercadoPagoEnabled(config.mercadopagoEnabled);
    });
  }, [store]);

  useEffect(() => {
    if (!store || !pix) return;
    const timer = window.setInterval(() => {
      void appSupabase
        .from("subscriptions")
        .select(
          "plan_key,status,trial_ends_at,current_period_ends_at,cancel_at_period_end,payment_method",
        )
        .eq("store_id", store.id)
        .maybeSingle()
        .then(({ data }) => {
          if (!data) return;
          const renewedAt = data.current_period_ends_at;
          const wasRenewed = pix.previousPeriodEnd
            ? Boolean(renewedAt && Date.parse(renewedAt) > Date.parse(pix.previousPeriodEnd))
            : Boolean(renewedAt);
          if (data.status === "active" && wasRenewed) {
            setSubscription(data as Subscription);
            setPix(null);
            setNotice("Pagamento confirmado. O plano da loja está ativo.");
          }
        });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [pix, store]);

  async function startCheckout(method: "pix" | "card") {
    if (!store) return;
    setBusy(method);
    setPix(null);
    setNotice("");
    const { data: sessionData } = await appSupabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) {
      setBusy("");
      setNotice("Sua sessão expirou. Entre novamente para continuar.");
      return;
    }
    const result = await createMerchantCheckout({
      data: { accessToken: token, storeId: store.id, method },
    });
    setBusy("");
    if (!result.success) {
      setNotice(result.message);
      return;
    }
    if (result.method === "card") {
      window.location.assign(result.checkoutUrl);
      return;
    }
    setPix({
      qrCode: result.qrCode,
      expiresAt: result.expiresAt,
      ticketUrl: result.ticketUrl,
      previousPeriodEnd: subscription?.current_period_ends_at ?? null,
    });
    setNotice("Pix gerado. O plano será liberado quando o Mercado Pago confirmar o pagamento.");
  }

  return (
    <PanelFrame title="Planos" storeName={store?.name}>
      <PanelState loading={loading} error={error}>
        {!store ? (
          <p className="mt-6 rounded-xl bg-white p-5">Nenhuma loja disponível.</p>
        ) : (
          <>
            {notice && (
              <p role="status" className="mt-5 rounded-xl bg-[#eef1fb] p-4 text-sm text-[#14255c]">
                {notice}
              </p>
            )}
            <section className="mt-5 max-w-3xl rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
              <p className="text-sm font-bold uppercase tracking-wide text-slate-500">
                Plano atual
              </p>
              <h2 className="mt-2 text-2xl font-extrabold text-[#14255c]">
                {subscription?.status === "active"
                  ? "Plano Carimbou ativo"
                  : subscription?.status === "trial"
                    ? "Teste grátis"
                    : "Plano expirado"}
              </h2>
              <p className="mt-2 text-slate-600">
                {subscription?.status === "active"
                  ? "Sua loja está ativa no plano mensal."
                  : subscription?.status === "trial" && subscription.trial_ends_at
                    ? `Seu teste grátis termina em ${new Date(subscription.trial_ends_at).toLocaleDateString("pt-BR")}.`
                    : "Escolha um pagamento para ativar ou renovar sua loja."}
              </p>
              {subscription?.current_period_ends_at && (
                <p className="mt-3 rounded-xl bg-[#eef1fb] p-3 text-sm text-[#14255c]">
                  Próxima renovação até{" "}
                  {new Date(subscription.current_period_ends_at).toLocaleDateString("pt-BR")}
                </p>
              )}
              <div className="mt-6 rounded-2xl bg-[#14255c] p-5 text-white">
                <p className="text-sm font-semibold text-white/75">Plano mensal</p>
                <p className="mt-1 text-3xl font-extrabold">
                  R$ 19,90<span className="text-base font-semibold text-white/75"> / mês</span>
                </p>
                <p className="mt-2 text-sm text-white/80">
                  Cartão com renovação mensal ou pagamento Pix para renovar por mais um mês.
                </p>
              </div>
              {!mercadoPagoEnabled && (
                <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                  <h3 className="font-bold text-amber-950">Pagamentos aguardando configuração</h3>
                  <p className="mt-1 text-sm leading-6 text-amber-900">
                    O plano não será cobrado nem ativado até as credenciais e a confirmação de
                    pagamentos do Mercado Pago estarem configuradas no servidor.
                  </p>
                </div>
              )}
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={!mercadoPagoEnabled || busy !== "" || Boolean(pix)}
                  onClick={() => void startCheckout("card")}
                  className="min-h-12 rounded-xl bg-[#ff5c26] px-4 font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy === "card" ? "Abrindo Mercado Pago…" : "Assinar com cartão"}
                </button>
                <button
                  type="button"
                  disabled={!mercadoPagoEnabled || busy !== "" || Boolean(pix)}
                  onClick={() => void startCheckout("pix")}
                  className="min-h-12 rounded-xl border border-slate-300 px-4 font-bold text-[#14255c] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy === "pix" ? "Gerando Pix…" : "Pagar com Pix"}
                </button>
              </div>
              <p className="mt-3 text-xs leading-5 text-slate-500">
                O cartão usa assinatura mensal do Mercado Pago. O Pix gera uma cobrança de renovação
                por mês, que precisa ser paga novamente a cada período. Não enviamos nem salvamos
                dados do cartão neste sistema.
              </p>
            </section>

            {pix && (
              <section className="mt-4 max-w-3xl rounded-3xl border border-slate-200 bg-white p-6">
                <h2 className="text-lg font-bold text-[#14255c]">Pague pelo QR Code Pix</h2>
                <div className="mt-4 grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center">
                  <div className="mx-auto rounded-2xl border border-slate-200 p-3">
                    <QRCodeSVG value={pix.qrCode} size={208} level="M" />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-[#14255c]">
                      Pix copia e cola
                      <textarea
                        readOnly
                        value={pix.qrCode}
                        rows={4}
                        className="mt-2 w-full rounded-xl border border-slate-300 p-3 text-xs"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => void navigator.clipboard.writeText(pix.qrCode)}
                      className="mt-3 min-h-10 rounded-xl bg-[#14255c] px-4 text-sm font-bold text-white"
                    >
                      Copiar código Pix
                    </button>
                    <p className="mt-3 text-xs text-slate-500">
                      Código válido até {new Date(pix.expiresAt).toLocaleString("pt-BR")}. Esta tela
                      confere o status a cada 5 segundos.
                    </p>
                    {pix.ticketUrl && (
                      <a
                        href={pix.ticketUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-block text-sm font-semibold text-[#14255c] underline"
                      >
                        Abrir página do pagamento
                      </a>
                    )}
                  </div>
                </div>
              </section>
            )}
          </>
        )}
      </PanelState>
    </PanelFrame>
  );
}
