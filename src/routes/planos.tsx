import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { QRCodeSVG } from "qrcode.react";
import { appSupabase } from "@/lib/supabase-app";
import { PanelFrame, PanelState } from "@/components/panel-nav";
import { useStoreAccess } from "@/hooks/use-store-access";
import {
  cancelMerchantSubscription,
  createMerchantCheckout,
  getBillingAvailability,
} from "@/lib/platform.server";
import { getPlanDetails, PAID_PLANS, type PaidPlanKey } from "@/lib/plan-catalog";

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
  const [busy, setBusy] = useState<"pix" | "card" | "cancel" | "">("");
  const [selectedPlan, setSelectedPlan] = useState<PaidPlanKey>("base");
  const [pix, setPix] = useState<PixDetails | null>(null);
  const [pixModalOpen, setPixModalOpen] = useState(false);
  const [checkoutErrorMethod, setCheckoutErrorMethod] = useState<"pix" | "card" | null>(null);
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
      if (result.data?.plan_key && result.data.plan_key in PAID_PLANS)
        setSelectedPlan(result.data.plan_key as PaidPlanKey);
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
            setPixModalOpen(false);
            setNotice("Pagamento confirmado. O plano da loja está ativo.");
          }
        });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [pix, store]);

  useEffect(() => {
    if (!pixModalOpen || busy === "pix") return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setPixModalOpen(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [busy, pixModalOpen]);

  useEffect(() => {
    if (!store || new URLSearchParams(window.location.search).get("pagamento") !== "retorno")
      return;
    let attempts = 0;
    setNotice("Voltando do Mercado Pago. Aguardando a confirmação segura do pagamento…");
    const timer = window.setInterval(() => {
      attempts += 1;
      void appSupabase
        .from("subscriptions")
        .select(
          "plan_key,status,trial_ends_at,current_period_ends_at,cancel_at_period_end,payment_method",
        )
        .eq("store_id", store.id)
        .maybeSingle()
        .then(({ data }) => {
          if (!data) return;
          setSubscription(data as Subscription);
          const isActive =
            data.status === "active" &&
            (!data.current_period_ends_at || Date.parse(data.current_period_ends_at) > Date.now());
          if (isActive) {
            window.clearInterval(timer);
            setNotice("Pagamento confirmado. O plano da loja está ativo.");
          } else if (attempts >= 24) {
            window.clearInterval(timer);
            setNotice(
              "O Mercado Pago ainda não confirmou o pagamento. Esta tela será atualizada quando o webhook concluir; não faça outra cobrança enquanto estiver pendente.",
            );
          }
        });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [store]);

  async function startCheckout(method: "pix" | "card") {
    if (!store) return;
    let checkoutTab: Window | null = null;
    if (method === "card") {
      checkoutTab = window.open("about:blank", "_blank");
      if (!checkoutTab) {
        setNotice(
          "O navegador bloqueou a nova aba. Permita pop-ups para o Fidely e tente novamente.",
        );
        setCheckoutErrorMethod("card");
        return;
      }
      checkoutTab.document.title = "Abrindo pagamento · Fidely";
      checkoutTab.document.body.innerHTML =
        "<main style='font:16px system-ui,sans-serif;padding:40px;color:#14255c;text-align:center'>Preparando o pagamento seguro…</main>";
    }
    if (method === "pix") {
      setPix(null);
      setPixModalOpen(true);
    }
    setCheckoutErrorMethod(null);
    setBusy(method);
    setNotice("");
    try {
      const { data: sessionData } = await appSupabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        checkoutTab?.close();
        setNotice("Sua sessão expirou. Entre novamente para continuar.");
        setCheckoutErrorMethod(method);
        return;
      }
      const result = await createMerchantCheckout({
        data: { accessToken: token, storeId: store.id, method, planKey: selectedPlan },
      });
      if (!result.success) {
        checkoutTab?.close();
        setNotice(result.message);
        setCheckoutErrorMethod(method);
        if (method === "card") setPix(null);
        return;
      }
      if (result.method === "card") {
        if (checkoutTab && !checkoutTab.closed) checkoutTab.location.assign(result.checkoutUrl);
        return;
      }
      if (result.method === "updated" || result.method === "already-active") {
        checkoutTab?.close();
        setPixModalOpen(false);
        setNotice(
          result.method === "updated"
            ? `Plano ${PAID_PLANS[selectedPlan].name} atualizado. O Mercado Pago cuidará da próxima cobrança.`
            : "Este plano já está ativo na sua loja.",
        );
        const { data } = await appSupabase
          .from("subscriptions")
          .select(
            "plan_key,status,trial_ends_at,current_period_ends_at,cancel_at_period_end,payment_method",
          )
          .eq("store_id", store.id)
          .maybeSingle();
        if (data) setSubscription(data as Subscription);
        return;
      }
      setPix({
        qrCode: result.qrCode,
        expiresAt: result.expiresAt,
        ticketUrl: result.ticketUrl,
        previousPeriodEnd: subscription?.current_period_ends_at ?? null,
      });
      setNotice("Pix gerado. O plano será liberado quando o Mercado Pago confirmar o pagamento.");
    } catch {
      checkoutTab?.close();
      setNotice(
        method === "pix"
          ? "Não foi possível gerar o Pix agora. Confira sua conexão e tente novamente."
          : "Não foi possível abrir o pagamento com cartão agora. Confira sua conexão e tente novamente.",
      );
      setCheckoutErrorMethod(method);
      if (method === "card") setPix(null);
    } finally {
      setBusy("");
    }
  }

  async function cancelSubscription() {
    if (!store || !subscription) return;
    if (!window.confirm("Deseja cancelar a renovação do plano da loja?")) return;
    setBusy("cancel");
    setNotice("");
    const { data: sessionData } = await appSupabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) {
      setBusy("");
      setNotice("Sua sessão expirou. Entre novamente para continuar.");
      return;
    }
    const result = await cancelMerchantSubscription({
      data: { accessToken: token, storeId: store.id },
    });
    setBusy("");
    if (!result.success) {
      setNotice(result.message);
      return;
    }
    setSubscription({
      ...subscription,
      status: result.accessUntil ? "active" : "cancelled",
      cancel_at_period_end: Boolean(result.accessUntil),
    });
    setNotice(
      result.accessUntil
        ? `Renovação cancelada. O acesso continua até ${new Date(result.accessUntil).toLocaleDateString("pt-BR")}.`
        : "Assinatura cancelada. Você pode escolher um plano novamente quando quiser.",
    );
  }

  const planIsActive =
    subscription?.status === "active" &&
    (!subscription.current_period_ends_at ||
      Date.parse(subscription.current_period_ends_at) > Date.now());
  const trialIsActive =
    subscription?.status === "trial" &&
    Boolean(subscription.trial_ends_at && Date.parse(subscription.trial_ends_at) > Date.now());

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
                {planIsActive
                  ? `${getPlanDetails(subscription.plan_key).name} ativo`
                  : trialIsActive
                    ? "Teste grátis"
                    : subscription?.status === "past_due"
                      ? "Pagamento pendente"
                      : subscription?.status === "cancelled"
                        ? "Assinatura cancelada"
                        : "Plano expirado"}
              </h2>
              <p className="mt-2 text-slate-600">
                {planIsActive
                  ? `Sua loja pode manter até ${getPlanDetails(subscription.plan_key).maxCustomers} clientes cadastrados.`
                  : trialIsActive && subscription.trial_ends_at
                    ? `Seu teste grátis aceita até 100 clientes e termina em ${new Date(subscription.trial_ends_at).toLocaleDateString("pt-BR")}.`
                    : "Escolha um pagamento para ativar ou renovar sua loja."}
              </p>
              {subscription?.current_period_ends_at && (
                <p className="mt-3 rounded-xl bg-[#eef1fb] p-3 text-sm text-[#14255c]">
                  Próxima renovação até{" "}
                  {new Date(subscription.current_period_ends_at).toLocaleDateString("pt-BR")}
                </p>
              )}
              {subscription?.cancel_at_period_end && subscription.current_period_ends_at && (
                <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
                  Renovação cancelada. O acesso permanece disponível até{" "}
                  {new Date(subscription.current_period_ends_at).toLocaleDateString("pt-BR")}.
                </p>
              )}
              {subscription?.status === "active" &&
                subscription.payment_method === "card" &&
                !subscription.cancel_at_period_end && (
                  <button
                    type="button"
                    disabled={busy !== ""}
                    onClick={() => void cancelSubscription()}
                    className="mt-4 min-h-10 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-[#14255c] disabled:opacity-50"
                  >
                    {busy === "cancel" ? "Cancelando renovação…" : "Cancelar renovação"}
                  </button>
                )}
              <h3 className="mt-7 text-lg font-extrabold text-[#14255c]">
                Escolha o tamanho da sua loja
              </h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {(Object.values(PAID_PLANS) as (typeof PAID_PLANS)[PaidPlanKey][]).map((plan) => {
                  const selected = selectedPlan === plan.key;
                  return (
                    <button
                      key={plan.key}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setSelectedPlan(plan.key)}
                      className={`rounded-2xl border p-4 text-left transition ${selected ? "border-[#14255c] bg-[#eef1fb] ring-2 ring-[#14255c]/10" : "border-slate-200 bg-white hover:border-slate-400"}`}
                    >
                      <span className="text-sm font-bold text-[#14255c]">{plan.name}</span>
                      <span className="mt-2 block text-2xl font-extrabold text-[#14255c]">
                        R$ {plan.monthlyPrice.toFixed(2).replace(".", ",")}
                        <span className="text-xs font-semibold text-slate-500"> / mês</span>
                      </span>
                      <span className="mt-2 block text-sm text-slate-600">
                        Até {plan.maxCustomers} clientes
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-3 text-sm text-slate-600">
                O limite é contado por loja. Ao atingir o máximo, a loja continua vendo os clientes
                existentes e pode escolher um plano maior para cadastrar novos.
              </p>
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
              {pix && !pixModalOpen && (
                <button
                  type="button"
                  onClick={() => setPixModalOpen(true)}
                  className="mt-3 min-h-11 w-full rounded-xl border border-[#14255c] px-4 font-bold text-[#14255c]"
                >
                  Ver cobrança Pix pendente
                </button>
              )}
              <p className="mt-3 text-xs leading-5 text-slate-500">
                O cartão usa assinatura mensal do Mercado Pago. O Pix gera uma cobrança de renovação
                do plano selecionado por mês, que precisa ser paga novamente a cada período. Não
                enviamos nem salvamos dados do cartão neste sistema.
              </p>
            </section>

            {pixModalOpen && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c1638]/60 p-4 backdrop-blur-sm"
                onMouseDown={(event) => {
                  if (event.target === event.currentTarget && busy !== "pix")
                    setPixModalOpen(false);
                }}
              >
                <section
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="pix-modal-title"
                  className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-8"
                >
                  <button
                    type="button"
                    aria-label="Fechar pagamento Pix"
                    disabled={busy === "pix"}
                    onClick={() => setPixModalOpen(false)}
                    className="absolute right-4 top-4 grid size-10 place-items-center rounded-full text-xl text-slate-500 hover:bg-slate-100 disabled:cursor-wait disabled:opacity-40"
                  >
                    ×
                  </button>
                  <h2 id="pix-modal-title" className="pr-10 text-xl font-extrabold text-[#14255c]">
                    {busy === "card"
                      ? "Mudando para pagamento com cartão"
                      : pix
                        ? "Pague pelo QR Code Pix"
                        : "Preparando seu Pix"}
                  </h2>
                  {busy === "pix" || busy === "card" ? (
                    <div
                      role="status"
                      aria-live="polite"
                      className="grid justify-items-center py-10 text-center"
                    >
                      <span
                        aria-hidden="true"
                        className="size-12 animate-spin rounded-full border-4 border-[#dce3f4] border-t-[#ff5c26]"
                      />
                      <p className="mt-5 font-bold text-[#14255c]">
                        {busy === "pix"
                          ? "Gerando sua cobrança Pix…"
                          : "Preparando pagamento com cartão…"}
                      </p>
                      <p className="mt-2 max-w-sm text-sm text-slate-600">
                        {busy === "pix"
                          ? "Aguarde um instante. O QR Code aparecerá aqui assim que o Mercado Pago confirmar a cobrança."
                          : "Estamos cancelando o Pix pendente com segurança e abrindo o checkout do cartão."}
                      </p>
                    </div>
                  ) : pix ? (
                    <div className="mt-5 grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center">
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
                          Código válido até {new Date(pix.expiresAt).toLocaleString("pt-BR")}. Esta
                          tela confere o status a cada 5 segundos.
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
                        <button
                          type="button"
                          onClick={() => void startCheckout("card")}
                          className="mt-5 min-h-11 w-full rounded-xl border border-[#ff5c26] px-4 text-sm font-bold text-[#a8320b] hover:bg-orange-50"
                        >
                          Desistir do Pix e pagar com cartão
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="py-5">
                      <p className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-950">
                        {notice || "Não foi possível gerar o Pix agora. Tente novamente."}
                      </p>
                      <button
                        type="button"
                        onClick={() => void startCheckout(checkoutErrorMethod ?? "pix")}
                        className="mt-4 min-h-11 rounded-xl bg-[#14255c] px-5 font-bold text-white"
                      >
                        {checkoutErrorMethod === "card"
                          ? "Tentar cartão novamente"
                          : "Tentar gerar Pix novamente"}
                      </button>
                    </div>
                  )}
                </section>
              </div>
            )}
          </>
        )}
      </PanelState>
    </PanelFrame>
  );
}
