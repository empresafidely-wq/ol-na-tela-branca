import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { QRCodeSVG } from "qrcode.react";
import { ArrowRight, Gift, PlayCircle } from "lucide-react";
import { appSupabase } from "@/lib/supabase-app";
import { normalizeCustomerPhone } from "@/lib/customer-phone";
import { PanelFrame, PanelState } from "@/components/panel-nav";
import { useStoreAccess } from "@/hooks/use-store-access";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/painel")({ component: DashboardPage });

type RequestRow = {
  id: string;
  kind: "stamp" | "recovery";
  name: string;
  created_at: string;
  code?: string;
};

function recoveryChoices(code: string) {
  const choices = new Set([code]);
  while (choices.size < 3)
    choices.add(String(crypto.getRandomValues(new Uint8Array(1))[0]! % 100).padStart(2, "0"));
  return Array.from(choices).sort();
}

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

function DashboardPage() {
  const { store, role, loading, error } = useStoreAccess();
  const storeId = store?.id;
  const [introOpen, setIntroOpen] = useState(false);
  const [metrics, setMetrics] = useState({ customers: 0, today: 0, dormant: 0, rewards: 0 });
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");
  const [search, setSearch] = useState("");
  const [showCreateCard, setShowCreateCard] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [sharePhone, setSharePhone] = useState("");
  const [shareName, setShareName] = useState("");
  const [createdCustomerId, setCreatedCustomerId] = useState("");
  const [publicCardUrl, setPublicCardUrl] = useState("");
  const [creatingCard, setCreatingCard] = useState(false);
  const [results, setResults] = useState<
    { cardId: string; customer: string; balance: number; required: number }[]
  >([]);

  useEffect(() => {
    if (!storeId) return;
    let cancelled = false;
    void appSupabase.auth.getUser().then(({ data: { user } }) => {
      if (!cancelled && user && !user.user_metadata?.["fidely_intro_video_seen_at"])
        setIntroOpen(true);
    });
    return () => {
      cancelled = true;
    };
  }, [storeId]);

  async function dismissIntro() {
    setIntroOpen(false);
    const {
      data: { user },
    } = await appSupabase.auth.getUser();
    if (!user || user.user_metadata?.["fidely_intro_video_seen_at"]) return;
    await appSupabase.auth.updateUser({
      data: {
        ...user.user_metadata,
        fidely_intro_video_seen_at: new Date().toISOString(),
      },
    });
  }

  const refresh = useCallback(async () => {
    if (!store) return;
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const dormantBefore = new Date(
      Date.now() - store.inactive_days * 24 * 60 * 60 * 1000,
    ).toISOString();
    const [customers, stamps, rewards, inactive, stampQueue, recoveryQueue] = await Promise.all([
      appSupabase
        .from("customers")
        .select("id", { count: "exact", head: true })
        .eq("store_id", store.id),
      appSupabase
        .from("stamp_events")
        .select("id", { count: "exact", head: true })
        .eq("store_id", store.id)
        .eq("event_type", "stamp")
        .gte("created_at", since),
      appSupabase
        .from("redemptions")
        .select("id", { count: "exact", head: true })
        .eq("store_id", store.id),
      appSupabase
        .from("customers")
        .select("id", { count: "exact", head: true })
        .eq("store_id", store.id)
        .lt("last_access_at", dormantBefore),
      appSupabase
        .from("stamp_requests")
        .select("id,created_at,cards!inner(customers!inner(full_name))")
        .eq("store_id", store.id)
        .eq("status", "pending")
        .gt("expires_at", new Date().toISOString())
        .order("created_at"),
      appSupabase
        .from("recovery_requests")
        .select("id,created_at,verification_code,customers(full_name)")
        .eq("store_id", store.id)
        .eq("status", "pending")
        .gt("expires_at", new Date().toISOString())
        .order("created_at"),
    ]);
    setMetrics({
      customers: customers.count ?? 0,
      today: stamps.count ?? 0,
      dormant: inactive.count ?? 0,
      rewards: rewards.count ?? 0,
    });
    const stampRows = (stampQueue.data ?? []).map((row) => ({
      id: row.id,
      kind: "stamp" as const,
      created_at: row.created_at,
      name: (row.cards as unknown as { customers: { full_name: string } }).customers.full_name,
    }));
    const recoveryRows = (recoveryQueue.data ?? []).map((row) => ({
      id: row.id,
      kind: "recovery" as const,
      created_at: row.created_at,
      name: (row.customers as unknown as { full_name: string } | null)?.full_name ?? "Cliente",
      code: row.verification_code ?? "",
    }));
    if (
      [customers, stamps, rewards, inactive, stampQueue, recoveryQueue].some((query) => query.error)
    ) {
      setNotice(
        "Algumas informações não carregaram. Aplique as migrations mais recentes no Supabase e atualize o painel.",
      );
    }
    setRequests(
      [...stampRows, ...recoveryRows].sort((a, b) => a.created_at.localeCompare(b.created_at)),
    );
  }, [store]);

  useEffect(() => {
    void refresh();
  }, [refresh]);
  useEffect(() => {
    if (!store) {
      setPublicCardUrl("");
      return;
    }
    setPublicCardUrl(`${window.location.origin}/c/${store.slug}`);
  }, [store]);
  useEffect(() => {
    if (!store) return;
    const channel = appSupabase
      .channel(`dashboard-${store.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "stamp_requests",
          filter: `store_id=eq.${store.id}`,
        },
        () => void refresh(),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "store_request_signals",
          filter: `store_id=eq.${store.id}`,
        },
        () => void refresh(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "stamp_events", filter: `store_id=eq.${store.id}` },
        () => void refresh(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "redemptions", filter: `store_id=eq.${store.id}` },
        () => void refresh(),
      )
      .subscribe();
    const timer = window.setInterval(() => void refresh(), 8000);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      void appSupabase.removeChannel(channel);
    };
  }, [store, refresh]);

  async function respondToRequest(request: RequestRow, approve: boolean, code?: string) {
    if (!store) return;
    setBusyId(request.id);
    setNotice("");
    const result =
      request.kind === "stamp"
        ? await appSupabase.rpc("respond_stamp_request", {
            p_request_id: request.id,
            p_approve: approve,
          })
        : await appSupabase.rpc("staff_decide_recovery", {
            p_request_id: request.id,
            p_approve: approve,
            p_verification_code: code ?? null,
          });
    setBusyId("");
    if (result.error) setNotice(result.error.message);
    else if (
      request.kind === "stamp" &&
      (result.data as { expired?: boolean } | null)?.expired === true
    )
      setNotice("O pedido venceu. O cliente já pode solicitar novamente.");
    else if (request.kind === "recovery" && approve && result.data === false)
      setNotice(
        "Número incorreto. Confira o que o cliente informou; após três tentativas o pedido é cancelado.",
      );
    else setNotice(approve ? "Pedido confirmado." : "Pedido recusado.");
    await refresh();
  }

  async function searchCustomer(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!store || search.trim().length < 2) return;
    const { data, error: searchError } = await appSupabase
      .from("customers")
      .select(
        "id,full_name,cards!inner(id,card_cycles!inner(id,stamp_balance,stamps_required,completed_at,redeemed_at))",
      )
      .eq("store_id", store.id)
      .ilike("full_name", `%${search.trim()}%`)
      .limit(10);
    if (searchError) {
      setNotice("Não foi possível fazer a busca.");
      return;
    }
    setResults(
      (data ?? []).flatMap((row) => {
        const cards = row.cards as unknown as {
          id: string;
          card_cycles: {
            stamp_balance: number;
            stamps_required: number;
            redeemed_at: string | null;
          }[];
        }[];
        const card = cards[0];
        const cycle = card?.card_cycles.find((entry) => !entry.redeemed_at);
        return card && cycle
          ? [
              {
                cardId: card.id,
                customer: row.full_name,
                balance: cycle.stamp_balance,
                required: cycle.stamps_required,
              },
            ]
          : [];
      }),
    );
  }

  async function giveStamp(cardId: string) {
    if (!store) return;
    const { error: stampError } = await appSupabase.rpc("staff_stamp", {
      p_store_id: store.id,
      p_card_id: cardId,
      p_source: "search",
      p_idempotency_key: crypto.randomUUID(),
    });
    setNotice(stampError ? stampError.message : "Carimbo registrado.");
    await refresh();
  }

  async function generateCustomerAccessLink(customerId: string) {
    setCreatingCard(true);
    setNotice("");
    try {
      const { data: token, error: linkError } = await appSupabase.rpc(
        "staff_create_personal_link",
        { p_customer_id: customerId },
      );
      if (linkError || !token) {
        setNotice(
          `O cartão já está salvo em Clientes. Não consegui gerar o link: ${linkError?.message ?? "tente novamente"}`,
        );
        return;
      }
      setCreatedCustomerId("");
      setShareUrl(`${window.location.origin}/acesso/${token}`);
      setNotice("Cartão pronto. Envie o link ao cliente pelo WhatsApp.");
    } catch (error) {
      setNotice(
        `O cartão já está salvo em Clientes. Não consegui gerar o link: ${error instanceof Error ? error.message : "tente novamente"}`,
      );
    } finally {
      setCreatingCard(false);
    }
  }

  async function createCustomerCard(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!store || role !== "owner" || !privacyAccepted) return;
    setCreatingCard(true);
    setNotice("");
    setShareUrl("");
    setCreatedCustomerId("");
    setShareName(newCustomerName.trim());
    try {
      const phoneE164 = normalizeCustomerPhone(newCustomerPhone);
      const { data: customerId, error: createError } = await appSupabase.rpc(
        "staff_create_customer",
        {
          p_store_id: store.id,
          p_full_name: newCustomerName.trim(),
          p_phone_e164: phoneE164,
          p_privacy_version: "2026-12-29",
          p_promotions_opt_in: false,
        },
      );
      if (createError || !customerId) {
        setNotice(createError?.message ?? "Não foi possível criar o cartão. Tente novamente.");
        return;
      }
      setCreatedCustomerId(customerId);
      setSharePhone(phoneE164);
      setNewCustomerName("");
      setNewCustomerPhone("");
      setPrivacyAccepted(false);
      setShowCreateCard(false);
      await refresh();
      await generateCustomerAccessLink(customerId);
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Não foi possível criar o cartão. Tente novamente.",
      );
    } finally {
      setCreatingCard(false);
    }
  }

  function openCustomerWhatsApp() {
    if (!shareUrl || !sharePhone) return;
    const firstName = shareName.split(/\s+/)[0] || "Olá";
    const message = `${firstName}, aqui está seu cartão fidelidade: ${shareUrl}`;
    window.open(
      `https://wa.me/${sharePhone.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  return (
    <PanelFrame
      title="Início"
      storeName={store?.name}
      blocked={Boolean(store && !store.entitled)}
      accessStatus={store?.subscription_status}
    >
      <Dialog
        open={introOpen}
        onOpenChange={(open) => {
          if (!open) void dismissIntro();
        }}
      >
        <DialogContent className="max-h-[92vh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-3xl border-0 p-5 sm:p-7">
          <DialogHeader className="pr-7 text-left">
            <div className="mb-1 flex items-center gap-2 text-sm font-bold uppercase tracking-[0.12em] text-emerald-700">
              <PlayCircle aria-hidden="true" className="size-5" />
              Bem-vindo ao Fidely
            </div>
            <DialogTitle className="text-2xl font-extrabold leading-tight text-[#14255c] sm:text-3xl">
              Veja como seu cartão fidelidade funciona
            </DialogTitle>
            <DialogDescription className="text-sm leading-6 text-slate-600 sm:text-base">
              Um passo a passo rápido para entender como seus clientes acessam o cartão e recebem
              carimbos.
            </DialogDescription>
          </DialogHeader>
          <video
            className="mt-1 aspect-video w-full rounded-2xl bg-slate-950"
            controls
            playsInline
            preload="metadata"
            aria-label="Videoaula de introdução ao cartão fidelidade Fidely"
          >
            <source src="/videoaula-fidely-primeiro-cartao.mp4" type="video/mp4" />
            Seu navegador não consegue reproduzir este vídeo. Tente abrir em outro navegador.
          </video>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-5 text-slate-500">
              Esta apresentação aparece uma vez por conta. Você pode rever o vídeo em Suporte 24h.
            </p>
            <button
              type="button"
              onClick={() => void dismissIntro()}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#14255c] px-5 font-bold text-white transition hover:bg-[#203b83] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200"
            >
              Ir ao painel
              <ArrowRight aria-hidden="true" className="size-4" />
            </button>
          </div>
        </DialogContent>
      </Dialog>
      <PanelState loading={loading} error={error}>
        {!store ? (
          <div className="mt-6 rounded-2xl bg-white p-6">
            <p>Não há loja vinculada a esta conta.</p>
            <Link
              to="/criar"
              className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#ff5c26] px-5 font-bold text-white"
            >
              Criar loja
            </Link>
          </div>
        ) : (
          <>
            <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["Clientes", metrics.customers],
                ["Carimbos nas últimas 24h", metrics.today],
                ["Sumidos", metrics.dormant],
                ["Prêmios entregues", metrics.rewards],
              ].map(([label, value]) => (
                <article key={label} className="rounded-2xl border border-slate-200 bg-white p-5">
                  <p className="text-sm font-semibold text-slate-600">{label}</p>
                  <p className="mt-2 text-3xl font-extrabold text-[#14255c]">{value}</p>
                </article>
              ))}
            </section>
            <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#14255c]">Prévia do cartão digital</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Veja o nome, a logo, o segmento, os carimbos e o prêmio como aparecem para o
                    cliente.
                  </p>
                </div>
                <Link
                  to="/configuracoes"
                  className="inline-flex min-h-10 items-center rounded-xl border border-slate-300 px-4 text-sm font-semibold text-[#14255c]"
                >
                  Personalizar cartão
                </Link>
              </div>
              <div className="mx-auto mt-5 max-w-xl [perspective:1100px]">
                <div
                  className="relative overflow-hidden rounded-[1.8rem] border border-white/30 p-4 text-white shadow-[0_28px_48px_-20px_rgba(0,40,26,0.55),inset_0_1px_0_rgba(255,255,255,0.35)] [transform:perspective(1100px)_rotateX(2deg)] sm:p-5"
                  style={{
                    background: `linear-gradient(135deg, ${store.brand_color} 0%, color-mix(in srgb, ${store.brand_color} 72%, #073d2a) 62%, #064b32 100%)`,
                  }}
                >
                  <div className="pointer-events-none absolute -right-8 -top-10 size-36 rounded-full border border-white/10 bg-white/5" />
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/[0.11] to-transparent" />
                  <div className="relative flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-white/80 bg-gradient-to-br from-[#fffef4] to-[#f1e8c9] text-2xl shadow-[0_9px_16px_-6px_rgba(0,24,16,0.55)]">
                        {store.logo_url ? (
                          <img
                            src={store.logo_url}
                            alt={`Logo de ${store.name}`}
                            className="size-full object-cover"
                          />
                        ) : (
                          (segmentIcons[store.business_type] ??
                          store.name.slice(0, 1).toUpperCase())
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-lg font-extrabold">{store.name}</p>
                        <p className="text-xs text-white/75">Cartão fidelidade</p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-2xl font-extrabold leading-none">
                        2/{store.stamps_required}
                      </p>
                      <p className="mt-1 text-[11px] text-white/75">carimbos</p>
                    </div>
                  </div>
                  <div className="relative mt-4 grid grid-cols-5 gap-2 rounded-2xl bg-black/15 px-3 py-3 sm:gap-2.5 sm:px-4">
                    {Array.from({ length: store.stamps_required }, (_, index) => (
                      <span
                        key={index}
                        className={`grid aspect-square max-h-12 place-items-center rounded-full ${index < 2 ? "-translate-y-1 bg-gradient-to-br from-[#ffe990]/30 to-[#f4b900]/10 text-[#ffd44f] drop-shadow-[0_8px_7px_rgba(0,24,16,0.55)]" : "bg-white/[0.07] text-white/35 drop-shadow-[0_6px_5px_rgba(0,24,16,0.4)]"}`}
                      >
                        {index === store.stamps_required - 1 ? (
                          <Gift
                            aria-hidden="true"
                            className="size-7 drop-shadow-[0_3px_3px_rgba(0,24,16,0.5)]"
                          />
                        ) : (
                          <span
                            aria-hidden="true"
                            className="text-2xl leading-none drop-shadow-[0_3px_3px_rgba(0,24,16,0.5)]"
                          >
                            {segmentIcons[store.business_type] ?? "✨"}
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
                        {store.reward_name}
                      </p>
                    </div>
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl border-2 border-white/80 bg-white text-[#14255c] shadow-sm">
                      <Gift aria-hidden="true" className="size-6" />
                    </span>
                  </div>
                </div>
                <p className="mt-2 text-center text-xs text-slate-500">
                  Exemplo visual · os carimbos mostrados são ilustrativos
                </p>
              </div>
            </section>
            {role === "owner" && (
              <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold text-[#14255c]">Novo cartão fidelidade</h2>
                    <p className="mt-1 text-sm text-slate-600">
                      Cadastre o cliente e entregue o acesso pelo WhatsApp.
                    </p>
                  </div>
                  {!showCreateCard && (
                    <button
                      onClick={() => setShowCreateCard(true)}
                      className="min-h-11 rounded-xl bg-[#ff5c26] px-5 font-bold text-white"
                    >
                      Criar cartão
                    </button>
                  )}
                </div>
                {showCreateCard && (
                  <form onSubmit={createCustomerCard} className="mt-5 grid gap-3 sm:max-w-xl">
                    <label className="text-sm font-semibold text-[#14255c]">
                      Nome do cliente
                      <input
                        required
                        minLength={2}
                        maxLength={120}
                        value={newCustomerName}
                        onChange={(event) => setNewCustomerName(event.target.value)}
                        className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3"
                      />
                    </label>
                    <label className="text-sm font-semibold text-[#14255c]">
                      WhatsApp com DDD
                      <input
                        required
                        type="tel"
                        autoComplete="tel"
                        value={newCustomerPhone}
                        onChange={(event) => setNewCustomerPhone(event.target.value)}
                        placeholder="(11) 99999-9999"
                        className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3"
                      />
                    </label>
                    <label className="flex items-start gap-2 text-sm leading-5 text-slate-700">
                      <input
                        required
                        type="checkbox"
                        checked={privacyAccepted}
                        onChange={(event) => setPrivacyAccepted(event.target.checked)}
                        className="mt-1 size-4 accent-[#14255c]"
                      />
                      O cliente confirmou que aceita a política de privacidade.
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button
                        disabled={creatingCard}
                        className="min-h-11 rounded-xl bg-[#14255c] px-5 font-bold text-white disabled:opacity-60"
                      >
                        {creatingCard ? "Criando…" : "Criar cartão"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCreateCard(false)}
                        className="min-h-11 rounded-xl border border-slate-300 px-4 font-semibold"
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                )}
                {shareUrl && (
                  <button
                    onClick={openCustomerWhatsApp}
                    className="mt-4 min-h-11 rounded-xl border border-slate-300 px-4 font-semibold text-[#14255c]"
                  >
                    Abrir WhatsApp para entregar o acesso
                  </button>
                )}
                {createdCustomerId && (
                  <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-950">
                    <span>O cartão está salvo, mas o link não ficou pronto.</span>
                    <button
                      disabled={creatingCard}
                      onClick={() => void generateCustomerAccessLink(createdCustomerId)}
                      className="min-h-10 rounded-lg bg-[#14255c] px-4 font-semibold text-white disabled:opacity-60"
                    >
                      {creatingCard ? "Gerando…" : "Gerar link novamente"}
                    </button>
                    <Link to="/clientes" className="font-semibold underline underline-offset-2">
                      Encontrar em Clientes
                    </Link>
                  </div>
                )}
              </section>
            )}
            <section className="mt-6 grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-xl font-bold text-[#14255c]">Pedidos esperando</h2>
                  <button
                    onClick={() => void refresh()}
                    className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-semibold"
                  >
                    Atualizar
                  </button>
                </div>
                {requests.length === 0 ? (
                  <p className="mt-4 text-slate-600">Nenhum pedido pendente agora.</p>
                ) : (
                  <ul className="mt-4 space-y-3">
                    {requests.map((request) => (
                      <li key={request.id} className="rounded-xl bg-slate-50 p-4">
                        <p className="font-semibold">
                          {request.kind === "stamp"
                            ? `${request.name} fez check-in e pediu um carimbo`
                            : `${request.name} quer abrir o cartão em outro celular`}
                        </p>
                        <p className="mt-1 text-sm text-slate-600">
                          {new Date(request.created_at).toLocaleTimeString("pt-BR", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {request.kind === "recovery" ? (
                            recoveryChoices(request.code ?? "").map((choice) => (
                              <button
                                key={choice}
                                disabled={busyId === request.id}
                                onClick={() => void respondToRequest(request, true, choice)}
                                className="min-h-11 rounded-lg bg-[#14255c] px-4 font-bold text-white"
                              >
                                {choice}
                              </button>
                            ))
                          ) : (
                            <button
                              disabled={busyId === request.id}
                              onClick={() => void respondToRequest(request, true)}
                              className="min-h-11 rounded-lg bg-[#14255c] px-4 font-bold text-white"
                            >
                              Confirmar carimbo
                            </button>
                          )}
                          <button
                            disabled={busyId === request.id}
                            onClick={() => void respondToRequest(request, false)}
                            className="min-h-11 rounded-lg border border-slate-300 px-4 font-bold text-slate-700"
                          >
                            Recusar
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="text-xl font-bold text-[#14255c]">Carimbar pela busca</h2>
                <form onSubmit={searchCustomer} className="mt-4 flex gap-2">
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    minLength={2}
                    placeholder="Nome do cliente"
                    className="min-h-12 min-w-0 flex-1 rounded-xl border border-slate-300 px-4"
                  />
                  <button className="min-h-12 rounded-xl bg-[#ff5c26] px-4 font-bold text-white">
                    Buscar
                  </button>
                </form>
                <ul className="mt-3 space-y-2">
                  {results.map((result) => (
                    <li
                      key={result.cardId}
                      className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3"
                    >
                      <div>
                        <p className="font-semibold">{result.customer}</p>
                        <p className="text-sm text-slate-600">
                          {result.balance}/{result.required} carimbos
                        </p>
                      </div>
                      <button
                        onClick={() => void giveStamp(result.cardId)}
                        className="min-h-11 rounded-lg bg-[#14255c] px-3 text-sm font-bold text-white"
                      >
                        Dar 1
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
            {notice && (
              <p role="status" className="mt-4 rounded-xl bg-[#eef1fb] p-4 text-sm text-[#14255c]">
                {notice}
              </p>
            )}
            <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#14255c]">QR do balcão</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Clientes apontam a câmera para abrir o cadastro do cartão desta loja.
                  </p>
                </div>
                <a
                  href={publicCardUrl || `/c/${store.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 font-semibold text-[#14255c]"
                >
                  Abrir cadastro público
                </a>
              </div>
              <div className="mt-5 grid gap-5 rounded-2xl bg-[#f8f7fb] p-4 sm:grid-cols-[minmax(0,1.2fr)_1fr] sm:items-center sm:p-5">
                <div
                  id="store-qr-print"
                  className="mx-auto w-full max-w-sm overflow-hidden rounded-[1.75rem] border border-white/30 p-5 text-center text-white shadow-[0_22px_42px_-24px_rgba(15,23,42,.7)]"
                  style={{ backgroundColor: store.brand_color }}
                >
                  <div className="flex items-center justify-center gap-3 text-left">
                    {store.logo_url ? (
                      <img
                        src={store.logo_url}
                        alt={`Logo da loja ${store.name}`}
                        className="size-16 rounded-2xl border border-white/60 bg-white object-cover shadow-md"
                      />
                    ) : (
                      <span className="grid size-16 place-items-center rounded-2xl border border-white/40 bg-white/15 text-2xl font-extrabold shadow-md">
                        {store.name.trim().charAt(0).toLocaleUpperCase("pt-BR")}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="break-words text-xl font-extrabold leading-tight">
                        {store.name}
                      </p>
                      <p className="mt-1 text-sm font-medium text-white/80">Cartão fidelidade</p>
                    </div>
                  </div>
                  <p className="mx-auto mt-5 max-w-[18rem] text-sm font-semibold leading-5 text-white/90">
                    Aponte a câmera e comece a juntar carimbos
                  </p>
                  <div className="store-qr-code mx-auto mt-4 grid size-64 max-w-full place-items-center rounded-[1.35rem] bg-white p-3 shadow-[0_12px_26px_-14px_rgba(0,0,0,.45)]">
                    {publicCardUrl ? (
                      <QRCodeSVG
                        value={publicCardUrl}
                        size={224}
                        level="H"
                        includeMargin
                        title={`QR para cadastro na loja ${store.name}`}
                        fgColor={store.brand_color}
                        bgColor="#ffffff"
                      />
                    ) : (
                      <div className="grid size-48 place-items-center text-sm text-slate-500">
                        Preparando o QR…
                      </div>
                    )}
                  </div>
                  <p className="mt-4 text-xs font-semibold uppercase tracking-[0.16em] text-white/75">
                    Escaneie para participar
                  </p>
                </div>
                <div className="text-center sm:text-left">
                  <h3 className="font-bold text-[#14255c]">Pronto para usar</h3>
                  <p className="mt-1 text-sm leading-6 text-slate-600">
                    Imprima e deixe no balcão. O QR leva direto ao cadastro, sem o cliente precisar
                    digitar o endereço.
                  </p>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="mt-3 min-h-10 rounded-lg bg-[#14255c] px-4 text-sm font-semibold text-white"
                  >
                    Imprimir QR
                  </button>
                </div>
              </div>
              <style>{`@media print { @page { size: A4 portrait; margin: 6mm; } body * { visibility: hidden !important; } #store-qr-print, #store-qr-print * { visibility: visible !important; } #store-qr-print { position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: space-between; gap: 5mm; box-sizing: border-box; width: 198mm; max-width: none; height: 285mm; margin: 0; padding: 12mm 10mm; border: 0 !important; border-radius: 8mm !important; box-shadow: none !important; print-color-adjust: exact; -webkit-print-color-adjust: exact; } #store-qr-print > div:first-child img, #store-qr-print > div:first-child > span { width: 30mm !important; height: 30mm !important; border-radius: 7mm !important; } #store-qr-print > div:first-child p:first-child { font-size: 30pt !important; line-height: 1.05 !important; } #store-qr-print > div:first-child p:last-child { font-size: 16pt !important; } #store-qr-print > p:nth-child(2) { max-width: none !important; margin: 4mm 0 0 !important; font-size: 18pt !important; line-height: 1.25 !important; } #store-qr-print .store-qr-code { width: 158mm !important; height: 158mm !important; max-width: none !important; margin: 0 auto !important; padding: 4mm !important; border-radius: 7mm !important; } #store-qr-print .store-qr-code svg { width: 150mm !important; height: 150mm !important; } #store-qr-print > p:last-child { margin: 0 !important; font-size: 15pt !important; letter-spacing: .12em !important; } }`}</style>
            </section>
            {role === "staff" && (
              <p className="mt-4 text-sm text-slate-500">
                Acesso de atendente. Ações exclusivas do dono ficam bloqueadas também no banco.
              </p>
            )}
          </>
        )}
      </PanelState>
    </PanelFrame>
  );
}
