import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { appSupabase } from "@/lib/supabase-app";
import { PanelFrame, PanelState } from "@/components/panel-nav";
import { useStoreAccess } from "@/hooks/use-store-access";
import { getOptionalFeatureStatus } from "@/lib/optional-config.server";

export const Route = createFileRoute("/configuracoes")({ component: SettingsPage });

function SettingsPage() {
  const { store, role, loading, error, reload } = useStoreAccess();
  const [name, setName] = useState("");
  const [interval, setInterval] = useState("240");
  const [perDay, setPerDay] = useState("1");
  const [inactive, setInactive] = useState("30");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [feature, setFeature] = useState({
    publicSupabaseConfigured: false,
    teamInviteEnabled: false,
    stripeTestEnabled: false,
  });

  useEffect(() => {
    if (!store) return;
    setName(store.name);
    setInterval(String(store.stamp_interval_minutes));
    setPerDay(String(store.max_stamps_per_day));
    setInactive(String(store.inactive_days));
    void getOptionalFeatureStatus().then(setFeature);
  }, [store]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!store || role !== "owner") return;
    setBusy(true);
    setNotice("");
    const { error: updateError } = await appSupabase
      .from("stores")
      .update({
        name: name.trim(),
        stamp_interval_minutes: Number(interval),
        max_stamps_per_day: Number(perDay),
        inactive_days: Number(inactive),
      })
      .eq("id", store.id);
    setBusy(false);
    setNotice(
      updateError
        ? updateError.message
        : "Configurações salvas. As regras novas valem para os próximos carimbos.",
    );
    if (!updateError) await reload();
  }

  return (
    <PanelFrame title="Configurações" storeName={store?.name}>
      <PanelState loading={loading} error={error}>
        {!store ? (
          <p className="mt-6 rounded-xl bg-white p-5">Nenhuma loja disponível.</p>
        ) : (
          <>
            {role === "owner" ? (
              <form
                onSubmit={save}
                className="mt-5 max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
              >
                <label className="block text-sm font-semibold text-[#14255c]">
                  Nome da loja
                  <input
                    required
                    minLength={2}
                    maxLength={80}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4"
                  />
                </label>
                <label className="block text-sm font-semibold text-[#14255c]">
                  Intervalo mínimo entre carimbos (horas)
                  <input
                    type="number"
                    min="0"
                    max="720"
                    step="1"
                    value={Number(interval) / 60}
                    onChange={(event) => setInterval(String(Number(event.target.value) * 60))}
                    className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4"
                  />
                  <span className="mt-1 block text-xs font-normal text-slate-500">
                    Hoje: {store.stamp_interval_minutes / 60} hora(s).
                  </span>
                </label>
                <label className="block text-sm font-semibold text-[#14255c]">
                  Máximo de carimbos por dia
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={perDay}
                    onChange={(event) => setPerDay(event.target.value)}
                    className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4"
                  />
                </label>
                <label className="block text-sm font-semibold text-[#14255c]">
                  Considerar cliente sumido após (dias)
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={inactive}
                    onChange={(event) => setInactive(event.target.value)}
                    className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4"
                  />
                </label>
                <button
                  disabled={busy}
                  className="min-h-12 rounded-xl bg-[#14255c] px-5 font-bold text-white disabled:opacity-50"
                >
                  {busy ? "Salvando…" : "Salvar configurações"}
                </button>
              </form>
            ) : (
              <p className="mt-5 rounded-xl bg-white p-5 text-slate-600">
                Apenas o dono pode alterar configurações da loja.
              </p>
            )}
            {notice && (
              <p
                role="status"
                className="mt-4 max-w-2xl rounded-xl bg-[#eef1fb] p-3 text-sm text-[#14255c]"
              >
                {notice}
              </p>
            )}
            <section className="mt-5 max-w-2xl rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-xl font-bold text-[#14255c]">Serviços conectados</h2>
              <ul className="mt-3 space-y-3 text-sm">
                <li className="flex justify-between gap-3">
                  <span>Configuração pública do Supabase</span>
                  <strong>{feature.publicSupabaseConfigured ? "Detectada" : "Pendente"}</strong>
                </li>
                <li className="flex justify-between gap-3">
                  <span>Recuperação de cartão e links pessoais</span>
                  <strong>{feature.teamInviteEnabled ? "Servidor configurado" : "Pendente"}</strong>
                </li>
                <li className="flex justify-between gap-3">
                  <span>Stripe de teste</span>
                  <strong>{feature.stripeTestEnabled ? "Chaves detectadas" : "Desativado"}</strong>
                </li>
              </ul>
              <p className="mt-4 text-xs leading-5 text-slate-500">
                Chaves privadas só podem ficar em segredos do servidor. Nunca use variáveis `VITE_`
                para elas.
              </p>
            </section>
          </>
        )}
      </PanelState>
    </PanelFrame>
  );
}
