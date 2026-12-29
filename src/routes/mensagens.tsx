import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { appSupabase } from "@/lib/supabase-app";
import { PanelFrame, PanelState } from "@/components/panel-nav";
import { useStoreAccess } from "@/hooks/use-store-access";

export const Route = createFileRoute("/mensagens")({ component: MessagesPage });
type MessageType = "miss-you" | "one-left" | "reward-ready" | "promotion";
type MessageCustomer = {
  id: string;
  full_name: string;
  phone_e164: string;
  last_access_at: string | null;
  accepted_promotions: boolean;
  stamp_balance: number;
  stamps_required: number;
  reward_ready: boolean;
};

const templates: Record<MessageType, string> = {
  "miss-you":
    "Oi, {nome}! Estamos com saudade de te ver por aqui. Quando quiser, seu cartão continua esperando.",
  "one-left":
    "Oi, {nome}! Falta só um carimbo para completar seu cartão. Passe na loja quando puder.",
  "reward-ready":
    "Oi, {nome}! Seu prêmio já está liberado. Mostre seu cartão no balcão para retirar.",
  promotion: "Oi, {nome}! Temos uma novidade para você. Passe na loja para saber mais.",
};

function MessagesPage() {
  const { store, loading, error } = useStoreAccess();
  const [rows, setRows] = useState<MessageCustomer[]>([]);
  const [template, setTemplate] = useState<MessageType>("miss-you");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    if (!store) return;
    void (async () => {
      const [customers, consents] = await Promise.all([
        appSupabase
          .from("customers")
          .select(
            "id,full_name,phone_e164,last_access_at,cards!inner(card_cycles(stamp_balance,stamps_required,completed_at,redeemed_at))",
          )
          .eq("store_id", store.id)
          .limit(500),
        appSupabase
          .from("consents")
          .select("customer_id,accepted,decided_at")
          .eq("store_id", store.id)
          .eq("consent_type", "promotions")
          .order("decided_at", { ascending: false }),
      ]);
      const latest = new Map<string, boolean>();
      for (const consent of consents.data ?? [])
        if (!latest.has(consent.customer_id)) latest.set(consent.customer_id, consent.accepted);
      setRows(
        (customers.data ?? []).map((row) => {
          const card = (
            row.cards as unknown as {
              card_cycles: {
                stamp_balance: number;
                stamps_required: number;
                completed_at: string | null;
                redeemed_at: string | null;
              }[];
            }[]
          )[0];
          const cycle = card?.card_cycles.find((item) => !item.redeemed_at);
          return {
            id: row.id,
            full_name: row.full_name,
            phone_e164: row.phone_e164,
            last_access_at: row.last_access_at,
            accepted_promotions: latest.get(row.id) ?? false,
            stamp_balance: cycle?.stamp_balance ?? 0,
            stamps_required: cycle?.stamps_required ?? 0,
            reward_ready: Boolean(cycle?.completed_at),
          };
        }),
      );
    })();
  }, [store]);

  const audience = useMemo(
    () => rows.filter((row) => template !== "promotion" || row.accepted_promotions),
    [rows, template],
  );
  async function openMessage(customer: MessageCustomer) {
    if (!store) return;
    setBusyId(customer.id);
    const { error: logError } = await appSupabase.rpc("staff_record_message_open", {
      p_customer_id: customer.id,
      p_template_key: template,
    });
    setBusyId("");
    if (logError) {
      setNotice(logError.message);
      return;
    }
    const text = templates[template].replace(
      "{nome}",
      customer.full_name.split(" ")[0] ?? customer.full_name,
    );
    const href = `https://wa.me/${customer.phone_e164.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
    window.open(href, "_blank", "noopener,noreferrer");
    setNotice(
      "Marcamos que o WhatsApp foi aberto. O envio é feito por você e não é confirmado pelo sistema.",
    );
  }

  return (
    <PanelFrame title="Mensagens" storeName={store?.name}>
      <PanelState loading={loading} error={error}>
        {!store ? (
          <p className="mt-6 rounded-xl bg-white p-5">Nenhuma loja disponível.</p>
        ) : (
          <>
            <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5">
              <label className="block text-sm font-semibold text-[#14255c]">
                Modelo de mensagem
                <select
                  value={template}
                  onChange={(event) => setTemplate(event.target.value as MessageType)}
                  className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4"
                >
                  <option value="miss-you">Sentimos sua falta</option>
                  <option value="one-left">Falta 1 carimbo</option>
                  <option value="reward-ready">Prêmio esperando</option>
                  <option value="promotion">Promoção — somente quem aceitou</option>
                </select>
              </label>
              <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm leading-6 text-slate-600">
                {templates[template].replace("{nome}", "Ana")}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                O sistema registra somente que o WhatsApp foi aberto; você escolhe e envia a
                mensagem.
              </p>
            </section>
            {notice && (
              <p role="status" className="mt-4 rounded-xl bg-[#eef1fb] p-3 text-sm text-[#14255c]">
                {notice}
              </p>
            )}
            <ul className="mt-5 grid gap-3">
              {audience.map((customer) => (
                <li
                  key={customer.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4"
                >
                  <div>
                    <p className="font-bold text-[#14255c]">{customer.full_name}</p>
                    <p className="text-sm text-slate-600">
                      {customer.phone_e164}
                      {template === "promotion" && " · aceitou promoções"}
                    </p>
                  </div>
                  <button
                    disabled={busyId === customer.id}
                    onClick={() => void openMessage(customer)}
                    className="min-h-11 rounded-xl bg-[#14255c] px-4 font-bold text-white"
                  >
                    Abrir WhatsApp
                  </button>
                </li>
              ))}
            </ul>
            {audience.length === 0 && (
              <p className="mt-5 rounded-2xl bg-white p-5 text-slate-600">
                {template === "promotion"
                  ? "Nenhum cliente aceitou promoções."
                  : "Ainda não há clientes nesta loja."}
              </p>
            )}
          </>
        )}
      </PanelState>
    </PanelFrame>
  );
}
