import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { appSupabase } from "@/lib/supabase-app";
import { PanelFrame, PanelState } from "@/components/panel-nav";
import { useStoreAccess } from "@/hooks/use-store-access";
import { getOptionalFeatureStatus } from "@/lib/optional-config.server";

export const Route = createFileRoute("/planos")({ component: PlansPage });
type Subscription = {
  plan_key: string;
  status: string;
  trial_ends_at: string | null;
  current_period_ends_at: string | null;
  cancel_at_period_end: boolean;
};

function PlansPage() {
  const { store, loading, error } = useStoreAccess();
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [stripeTest, setStripeTest] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!store) return;
    void Promise.all([
      appSupabase
        .from("subscriptions")
        .select("plan_key,status,trial_ends_at,current_period_ends_at,cancel_at_period_end")
        .eq("store_id", store.id)
        .maybeSingle(),
      getOptionalFeatureStatus(),
    ]).then(([result, config]) => {
      if (result.error)
        setNotice("Não foi possível carregar o plano. Confira se as migrations estão aplicadas.");
      setSubscription((result.data as Subscription | null) ?? null);
      setStripeTest(config.stripeTestEnabled);
    });
  }, [store]);

  return (
    <PanelFrame title="Planos" storeName={store?.name}>
      <PanelState loading={loading} error={error}>
        {!store ? (
          <p className="mt-6 rounded-xl bg-white p-5">Nenhuma loja disponível.</p>
        ) : (
          <>
            {notice && (
              <p role="status" className="mt-5 rounded-xl bg-amber-50 p-4 text-amber-950">
                {notice}
              </p>
            )}
            <section className="mt-5 max-w-2xl rounded-3xl border border-slate-200 bg-white p-6">
              <p className="text-sm font-bold uppercase tracking-wide text-slate-500">
                Plano atual
              </p>
              <h2 className="mt-2 text-2xl font-extrabold text-[#14255c]">Teste grátis</h2>
              <p className="mt-2 text-slate-600">
                A loja pode continuar usando o teste grátis. Não há cobrança ativa nesta
                configuração.
              </p>
              {subscription && (
                <p className="mt-4 rounded-xl bg-[#eef1fb] p-4 text-sm text-[#14255c]">
                  Situação: {subscription.status}
                  {subscription.trial_ends_at
                    ? ` · termina em ${new Date(subscription.trial_ends_at).toLocaleDateString("pt-BR")}`
                    : ""}
                </p>
              )}
            </section>
            <section className="mt-4 max-w-2xl rounded-3xl border border-amber-200 bg-amber-50 p-6">
              <h2 className="text-lg font-bold text-amber-950">Cobrança por cartão indisponível</h2>
              <p className="mt-2 text-sm leading-6 text-amber-900">
                {stripeTest
                  ? "As chaves de teste estão presentes, mas o Checkout e o webhook ainda precisam ser implementados e validados."
                  : "Stripe está desativado até as chaves de teste e o webhook verificado serem configurados no servidor."}{" "}
                O sistema não cobra nem marca uma assinatura como paga.
              </p>
            </section>
          </>
        )}
      </PanelState>
    </PanelFrame>
  );
}
