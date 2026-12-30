import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PanelFrame, PanelState } from "@/components/panel-nav";
import { useStoreAccess } from "@/hooks/use-store-access";
import {
  daysSince,
  PRESET_TEMPLATES,
  recommendationFor,
  recoveryPlanFor,
  renderMessage,
  wasMessageSentForTrigger,
  type MessageSendRecord,
  type MessageCategory,
  type MessageCustomerState,
  type RecoveryPlan,
  type MessageTemplate,
} from "@/lib/message-templates";
import { appSupabase } from "@/lib/supabase-app";

export const Route = createFileRoute("/mensagens")({ component: MessagesPage });

type MessageCustomer = MessageCustomerState & {
  id: string;
  fullName: string;
  phone: string;
  rewardName: string;
  acceptedPromotions: boolean;
  isDemo?: boolean;
  cycleStartedAt?: string | null;
};
type SentMessageLog = {
  id: string;
  customer_id: string;
  template_key: string;
  whatsapp_opened_at: string;
  sent_at: string;
};
type MessageView = "queue" | "waiting" | "sent";
type Segment =
  | "all"
  | "check-in"
  | "one-left"
  | "reward-ready"
  | "miss-you-30"
  | "miss-you-60"
  | "miss-you-90"
  | "welcome";
const CUSTOM_STORAGE_PREFIX = "carimbou:message-templates:";
const SEGMENTS: { id: Segment; title: string; description: string; templateId?: string }[] = [
  { id: "all", title: "Todos os clientes", description: "Veja a lista completa." },
  {
    id: "check-in",
    title: "Visita recente",
    description: "Agradeça quem carimbou hoje ou ontem.",
    templateId: "check-in",
  },
  {
    id: "one-left",
    title: "Falta 1 carimbo",
    description: "Convide quem está perto de liberar o prêmio.",
    templateId: "one-left",
  },
  {
    id: "reward-ready",
    title: "Prêmio disponível",
    description: "Avise quem já pode resgatar.",
    templateId: "reward-ready",
  },
  {
    id: "miss-you-30",
    title: "Sumidos há 30 a 59 dias",
    description: "Faça o primeiro convite para voltar.",
    templateId: "miss-you",
  },
  {
    id: "miss-you-60",
    title: "Sentimos sua falta · 60 a 89 dias",
    description: "Uma mensagem pessoal de saudade, sem presumir por que o cliente sumiu.",
    templateId: "miss-you-60",
  },
  {
    id: "miss-you-90",
    title: "Inativos há 90 dias ou mais",
    description: "Convide com cuidado quem está há bastante tempo sem visitar.",
    templateId: "miss-you-90",
  },
  {
    id: "welcome",
    title: "Boas-vindas",
    description: "Clientes que ainda não receberam carimbo.",
    templateId: "welcome",
  },
];
const SEGMENT_BY_TEMPLATE: Partial<Record<string, Segment>> = {
  "check-in": "check-in",
  "one-left": "one-left",
  "reward-ready": "reward-ready",
  "miss-you": "miss-you-30",
  "miss-you-60": "miss-you-60",
  "miss-you-90": "miss-you-90",
  welcome: "welcome",
};
const DEMO_CUSTOMERS: MessageCustomer[] = [
  {
    id: "demo-01",
    fullName: "Ana Costa",
    phone: "",
    rewardName: "corte grátis",
    acceptedPromotions: true,
    stampBalance: 2,
    stampsRequired: 5,
    rewardReady: false,
    lastStampAt: daysAgo(0),
    isDemo: true,
  },
  {
    id: "demo-02",
    fullName: "Bruno Lima",
    phone: "",
    rewardName: "barba grátis",
    acceptedPromotions: false,
    stampBalance: 3,
    stampsRequired: 5,
    rewardReady: false,
    lastStampAt: daysAgo(1),
    isDemo: true,
  },
  {
    id: "demo-03",
    fullName: "Camila Rocha",
    phone: "",
    rewardName: "corte grátis",
    acceptedPromotions: true,
    stampBalance: 1,
    stampsRequired: 5,
    rewardReady: false,
    lastStampAt: daysAgo(0),
    isDemo: true,
  },
  {
    id: "demo-04",
    fullName: "Diego Alves",
    phone: "",
    rewardName: "corte + barba",
    acceptedPromotions: false,
    stampBalance: 4,
    stampsRequired: 5,
    rewardReady: false,
    lastStampAt: daysAgo(3),
    isDemo: true,
  },
  {
    id: "demo-05",
    fullName: "Elisa Martins",
    phone: "",
    rewardName: "hidratação",
    acceptedPromotions: true,
    stampBalance: 7,
    stampsRequired: 8,
    rewardReady: false,
    lastStampAt: daysAgo(12),
    isDemo: true,
  },
  {
    id: "demo-06",
    fullName: "Felipe Santos",
    phone: "",
    rewardName: "corte grátis",
    acceptedPromotions: false,
    stampBalance: 5,
    stampsRequired: 5,
    rewardReady: true,
    lastStampAt: daysAgo(2),
    isDemo: true,
  },
  {
    id: "demo-07",
    fullName: "Giovana Souza",
    phone: "",
    rewardName: "barba grátis",
    acceptedPromotions: true,
    stampBalance: 8,
    stampsRequired: 8,
    rewardReady: true,
    lastStampAt: daysAgo(4),
    isDemo: true,
  },
  {
    id: "demo-08",
    fullName: "Heitor Oliveira",
    phone: "",
    rewardName: "corte grátis",
    acceptedPromotions: false,
    stampBalance: 2,
    stampsRequired: 5,
    rewardReady: false,
    lastStampAt: daysAgo(32),
    isDemo: true,
  },
  {
    id: "demo-09",
    fullName: "Isabela Ferreira",
    phone: "",
    rewardName: "barba grátis",
    acceptedPromotions: true,
    stampBalance: 1,
    stampsRequired: 5,
    rewardReady: false,
    lastStampAt: daysAgo(38),
    isDemo: true,
  },
  {
    id: "demo-10",
    fullName: "João Pedro",
    phone: "",
    rewardName: "corte + barba",
    acceptedPromotions: false,
    stampBalance: 4,
    stampsRequired: 5,
    rewardReady: false,
    lastStampAt: daysAgo(55),
    isDemo: true,
  },
  {
    id: "demo-11",
    fullName: "Karla Mendes",
    phone: "",
    rewardName: "corte grátis",
    acceptedPromotions: true,
    stampBalance: 2,
    stampsRequired: 5,
    rewardReady: false,
    lastStampAt: daysAgo(60),
    isDemo: true,
  },
  {
    id: "demo-12",
    fullName: "Lucas Ribeiro",
    phone: "",
    rewardName: "barba grátis",
    acceptedPromotions: false,
    stampBalance: 3,
    stampsRequired: 5,
    rewardReady: false,
    lastStampAt: daysAgo(68),
    isDemo: true,
  },
  {
    id: "demo-13",
    fullName: "Marina Cardoso",
    phone: "",
    rewardName: "corte grátis",
    acceptedPromotions: true,
    stampBalance: 0,
    stampsRequired: 5,
    rewardReady: false,
    lastStampAt: daysAgo(82),
    isDemo: true,
  },
  {
    id: "demo-14",
    fullName: "Nicolas Gomes",
    phone: "",
    rewardName: "corte + barba",
    acceptedPromotions: false,
    stampBalance: 1,
    stampsRequired: 5,
    rewardReady: false,
    lastStampAt: daysAgo(90),
    isDemo: true,
  },
  {
    id: "demo-15",
    fullName: "Olívia Barros",
    phone: "",
    rewardName: "hidratação",
    acceptedPromotions: true,
    stampBalance: 3,
    stampsRequired: 8,
    rewardReady: false,
    lastStampAt: daysAgo(115),
    isDemo: true,
  },
  {
    id: "demo-16",
    fullName: "Pedro Henrique",
    phone: "",
    rewardName: "corte grátis",
    acceptedPromotions: false,
    stampBalance: 2,
    stampsRequired: 5,
    rewardReady: false,
    lastStampAt: daysAgo(180),
    isDemo: true,
  },
  {
    id: "demo-17",
    fullName: "Rafaela Dias",
    phone: "",
    rewardName: "barba grátis",
    acceptedPromotions: true,
    stampBalance: 0,
    stampsRequired: 5,
    rewardReady: false,
    lastStampAt: null,
    isDemo: true,
  },
  {
    id: "demo-18",
    fullName: "Samuel Nunes",
    phone: "",
    rewardName: "corte grátis",
    acceptedPromotions: false,
    stampBalance: 0,
    stampsRequired: 5,
    rewardReady: false,
    lastStampAt: null,
    isDemo: true,
  },
  {
    id: "demo-19",
    fullName: "Tainá Lopes",
    phone: "",
    rewardName: "corte + barba",
    acceptedPromotions: true,
    stampBalance: 3,
    stampsRequired: 5,
    rewardReady: false,
    lastStampAt: daysAgo(20),
    isDemo: true,
  },
  {
    id: "demo-20",
    fullName: "Vitor Araújo",
    phone: "",
    rewardName: "corte grátis",
    acceptedPromotions: false,
    stampBalance: 1,
    stampsRequired: 5,
    rewardReady: false,
    lastStampAt: daysAgo(15),
    isDemo: true,
  },
];

function daysAgo(days: number) {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

async function loadSentMessageLogs(storeId: string): Promise<SentMessageLog[]> {
  const pageSize = 500;
  const logs: SentMessageLog[] = [];
  let from = 0;
  while (true) {
    const { data, error } = await appSupabase
      .from("message_logs")
      .select("id,customer_id,template_key,whatsapp_opened_at,sent_at")
      .eq("store_id", storeId)
      .not("sent_at", "is", null)
      .order("sent_at", { ascending: false })
      .range(from, from + pageSize - 1);
    if (error) throw error;
    const page = (data ?? []).filter(
      (log): log is typeof log & { sent_at: string } => log.sent_at !== null,
    );
    logs.push(...page);
    if (page.length < pageSize) return logs;
    from += pageSize;
  }
}

function MessageEditorPage() {
  const { store, loading, error } = useStoreAccess();
  const [rows, setRows] = useState<MessageCustomer[]>([]);
  const [loadingRows, setLoadingRows] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [customTemplates, setCustomTemplates] = useState<MessageTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState("recommended");
  const [segment, setSegment] = useState<Segment>("all");
  const [showEditor, setShowEditor] = useState(false);
  const [templateName, setTemplateName] = useState("");
  const [templateBody, setTemplateBody] = useState(PRESET_TEMPLATES[0]!.body);
  const [templateCategory, setTemplateCategory] = useState<MessageCategory>("service");
  const [notice, setNotice] = useState("");
  const [sentLogs, setSentLogs] = useState<SentMessageLog[]>([]);
  const [messageView, setMessageView] = useState<MessageView>("queue");
  const [demoMode, setDemoMode] = useState(false);
  const [demoPreview, setDemoPreview] = useState<{ name: string; message: string } | null>(null);
  const [confirmingSent, setConfirmingSent] = useState(false);
  const [confirmSentError, setConfirmSentError] = useState("");
  const [sentConfirmation, setSentConfirmation] = useState<{
    customerId: string;
    templateKey: string;
    templateName: string;
    logStatus: "pending" | "ready" | "failed";
  } | null>(null);

  useEffect(() => {
    if (!store) return;
    let active = true;
    setLoadingRows(true);
    setLoadError("");
    setRows([]);
    setSentLogs([]);
    const storageKey = `${CUSTOM_STORAGE_PREFIX}${store.id}`;
    try {
      const saved = localStorage.getItem(storageKey);
      const parsed = saved ? (JSON.parse(saved) as MessageTemplate[]) : [];
      if (active && Array.isArray(parsed)) setCustomTemplates(parsed);
    } catch {
      if (active) setCustomTemplates([]);
    }

    void (async () => {
      const [customersResult, consentsResult, historyResult] = await Promise.all([
        appSupabase
          .from("customers")
          .select(
            "id,full_name,phone_e164,cards!inner(id,card_cycles(id,stamp_balance,stamps_required,completed_at,redeemed_at,started_at,stamp_events(id,event_type,created_at,reverses_event_id)))",
          )
          .eq("store_id", store.id)
          .limit(500),
        appSupabase
          .from("consents")
          .select("customer_id,accepted,decided_at")
          .eq("store_id", store.id)
          .eq("consent_type", "promotions")
          .order("decided_at", { ascending: false }),
        loadSentMessageLogs(store.id),
      ]);
      if (!active) return;
      if (customersResult.error || consentsResult.error) {
        setLoadError("Não foi possível carregar os clientes e os últimos carimbos.");
        setRows([]);
        setLoadingRows(false);
        return;
      }

      const consentByCustomer = new Map<string, boolean>();
      for (const consent of consentsResult.data ?? [])
        if (!consentByCustomer.has(consent.customer_id))
          consentByCustomer.set(consent.customer_id, consent.accepted);

      type StampEvent = {
        id: string;
        event_type: string;
        created_at: string;
        reverses_event_id: string | null;
      };
      type Cycle = {
        stamp_balance: number;
        stamps_required: number;
        reward_snapshot: string;
        completed_at: string | null;
        redeemed_at: string | null;
        started_at: string;
        stamp_events?: StampEvent[];
      };
      type Card = { card_cycles?: Cycle[] };
      type CustomerRow = {
        id: string;
        full_name: string;
        phone_e164: string;
        cards?: Card[];
      };

      const customers = (customersResult.data ?? []) as unknown as CustomerRow[];
      setRows(
        customers.map((customer) => {
          const cards = customer.cards ?? [];
          const cycles = cards.flatMap((card) => card.card_cycles ?? []);
          const currentCycle = cycles
            .filter((cycle) => !cycle.redeemed_at)
            .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at))[0];
          const events = cycles.flatMap((cycle) => cycle.stamp_events ?? []);
          const reversed = new Set(
            events
              .map((event) => event.reverses_event_id)
              .filter((eventId): eventId is string => Boolean(eventId)),
          );
          const lastStampAt =
            events
              .filter((event) => event.event_type === "stamp" && !reversed.has(event.id))
              .map((event) => event.created_at)
              .sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null;
          return {
            id: customer.id,
            fullName: customer.full_name,
            phone: customer.phone_e164,
            rewardName: currentCycle?.reward_snapshot ?? "seu prêmio",
            acceptedPromotions: consentByCustomer.get(customer.id) ?? false,
            stampBalance: currentCycle?.stamp_balance ?? 0,
            stampsRequired: currentCycle?.stamps_required ?? 0,
            rewardReady: Boolean(currentCycle?.completed_at),
            lastStampAt,
            cycleStartedAt: currentCycle?.started_at ?? null,
          };
        }),
      );
      setSentLogs(historyResult);
      setLoadingRows(false);
    })().catch(() => {
      if (!active) return;
      setLoadError(
        "Não foi possível carregar os clientes e o histórico de mensagens. Atualize a página e tente novamente.",
      );
      setLoadingRows(false);
    });

    return () => {
      active = false;
    };
  }, [store]);

  const templates = useMemo(() => [...PRESET_TEMPLATES, ...customTemplates], [customTemplates]);
  const sentSignals = useMemo<MessageSendRecord[]>(
    () =>
      sentLogs.map((log) => ({
        customerId: log.customer_id,
        templateKey: log.template_key,
        sentAt: log.sent_at,
      })),
    [sentLogs],
  );
  const chosenTemplate = templates.find((template) => template.id === selectedTemplateId);
  const visibleRows = demoMode ? DEMO_CUSTOMERS : rows;
  const segmentCustomers = (target: Segment) =>
    visibleRows.filter((customer) => {
      if (target === "all") return true;
      if (target === "miss-you-30") {
        const plan = recoveryPlanFor(customer, sentSignals);
        return plan.status === "ready" && plan.templateId === "miss-you";
      }
      if (target === "miss-you-60") {
        const plan = recoveryPlanFor(customer, sentSignals);
        return plan.status === "ready" && plan.templateId === "miss-you-60";
      }
      if (target === "miss-you-90") {
        const plan = recoveryPlanFor(customer, sentSignals);
        return plan.status === "ready" && plan.templateId === "miss-you-90";
      }
      return recommendationFor(customer) === target;
    });
  const audienceSegment =
    selectedTemplateId === "recommended"
      ? segment
      : (SEGMENT_BY_TEMPLATE[chosenTemplate?.id ?? ""] ?? segment);
  const audience = segmentCustomers(audienceSegment).filter((customer) => {
    if (chosenTemplate?.category === "promotion" && !customer.acceptedPromotions) return false;
    return isTemplateEligible(customer, templateForSegment(customer, audienceSegment));
  });
  const visibleSentLogs = demoMode ? [] : sentLogs;
  const waitingEntries: { customer: MessageCustomer; plan: RecoveryPlan }[] = [];
  for (const customer of visibleRows) {
    const plan = recoveryPlanFor(customer, sentSignals);
    if (plan.status === "waiting" || plan.status === "complete")
      waitingEntries.push({ customer, plan });
  }

  function templateFor(customer: MessageCustomer) {
    return templateForSegment(customer, segment);
  }

  function templateForSegment(
    customer: MessageCustomer,
    target: Segment,
    applySelectedTemplate = true,
  ) {
    if (applySelectedTemplate && selectedTemplateId !== "recommended" && chosenTemplate)
      return chosenTemplate;
    if (target === "all") {
      const recommended = recommendationFor(customer);
      if (recommended === "one-left" || recommended === "reward-ready") {
        const priorityTemplate = templates.find((template) => template.id === recommended)!;
        if (!hasSentForCurrentTrigger(customer, priorityTemplate)) return priorityTemplate;
        const recoveryPlan = recoveryPlanFor(customer, sentSignals);
        if (recoveryPlan.status === "ready")
          return templates.find((template) => template.id === recoveryPlan.templateId)!;
        return priorityTemplate;
      }
      const recoveryPlan = recoveryPlanFor(customer, sentSignals);
      if (recommended.startsWith("miss-you") && recoveryPlan.status === "ready")
        return templates.find((template) => template.id === recoveryPlan.templateId)!;
      return templates.find((template) => template.id === recommended) ?? PRESET_TEMPLATES[0]!;
    }
    const segmentTemplateId = SEGMENTS.find((item) => item.id === target)?.templateId;
    if (segmentTemplateId)
      return (
        templates.find((template) => template.id === segmentTemplateId) ?? PRESET_TEMPLATES[0]!
      );
    const recommendedId = recommendationFor(customer);
    return templates.find((template) => template.id === recommendedId) ?? PRESET_TEMPLATES[0]!;
  }

  function pendingCustomersForSegment(target: Segment) {
    return segmentCustomers(target).filter((customer) => {
      const template = templateForSegment(customer, target, false);
      if (template.category === "promotion" && !customer.acceptedPromotions) return false;
      return isTemplateEligible(customer, template);
    });
  }

  function isTemplateEligible(customer: MessageCustomer, template: MessageTemplate) {
    if (template.id.startsWith("miss-you")) {
      const plan = recoveryPlanFor(customer, sentSignals);
      return plan.status === "ready" && plan.templateId === template.id;
    }
    return !hasSentForCurrentTrigger(customer, template);
  }

  function messageFor(template: MessageTemplate, customer: MessageCustomer) {
    return renderMessage(template.body, {
      name: customer.fullName.split(/\s+/)[0] ?? customer.fullName,
      store: store?.name ?? "nossa loja",
      stamps: customer.stampBalance,
      total: customer.stampsRequired,
      reward: customer.rewardName,
      days: daysSince(customer.lastStampAt),
    });
  }

  function hasSentForCurrentTrigger(customer: MessageCustomer, template: MessageTemplate) {
    const templateKey =
      template.category === "promotion" ? `promotion:${template.id}` : template.id;
    const triggerAt =
      template.id === "one-left" || template.id === "reward-ready" || template.id === "welcome"
        ? customer.cycleStartedAt
        : (customer.lastStampAt ?? customer.cycleStartedAt);
    return wasMessageSentForTrigger(customer.id, templateKey, triggerAt, sentSignals);
  }

  function saveTemplate() {
    const name = templateName.trim();
    const body = templateBody.trim();
    if (!name || !body) {
      setNotice("Informe um nome e escreva o texto do modelo.");
      return;
    }
    if (body.length > 1000) {
      setNotice("O modelo pode ter até 1.000 caracteres.");
      return;
    }
    const template: MessageTemplate = {
      id: crypto.randomUUID(),
      name,
      body,
      category: templateCategory,
    };
    const next = [...customTemplates, template];
    setCustomTemplates(next);
    if (store) localStorage.setItem(`${CUSTOM_STORAGE_PREFIX}${store.id}`, JSON.stringify(next));
    setSelectedTemplateId(template.id);
    setShowEditor(false);
    setNotice(`Modelo “${name}” salvo neste navegador.`);
  }

  function removeTemplate(id: string) {
    const next = customTemplates.filter((template) => template.id !== id);
    setCustomTemplates(next);
    if (store) localStorage.setItem(`${CUSTOM_STORAGE_PREFIX}${store.id}`, JSON.stringify(next));
    if (selectedTemplateId === id) setSelectedTemplateId("recommended");
    setNotice("Modelo personalizado removido deste navegador.");
  }

  async function openMessage(customer: MessageCustomer) {
    const template = templateFor(customer);
    if (customer.isDemo) {
      setDemoPreview({ name: customer.fullName, message: messageFor(template, customer) });
      return;
    }
    if (template.category === "promotion" && !customer.acceptedPromotions) {
      setNotice("Esse cliente não autorizou receber ofertas pelo WhatsApp.");
      return;
    }
    const text = messageFor(template, customer);
    const href = `https://wa.me/${customer.phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
    window.open(href, "_blank", "noopener,noreferrer");
    const templateKey =
      template.category === "promotion" ? `promotion:${template.id}` : template.id;
    setSentConfirmation({
      customerId: customer.id,
      templateKey,
      templateName: template.name,
      logStatus: "pending",
    });
    const { error: logError } = await appSupabase.rpc("staff_record_message_open", {
      p_customer_id: customer.id,
      p_template_key: templateKey,
    });
    if (logError) {
      setSentConfirmation((current) =>
        current?.customerId === customer.id && current.templateKey === templateKey
          ? { ...current, logStatus: "failed" }
          : current,
      );
      setNotice(
        "O WhatsApp abriu, mas não consegui preparar a confirmação. Confira a migração do Supabase.",
      );
      return;
    }
    setSentConfirmation((current) =>
      current?.customerId === customer.id && current.templateKey === templateKey
        ? { ...current, logStatus: "ready" }
        : current,
    );
    setNotice("WhatsApp aberto com a mensagem pronta. Ao voltar, confirme se conseguiu enviar.");
  }

  async function confirmMessageSent() {
    if (sentConfirmation?.logStatus !== "ready" || confirmingSent) return;
    setConfirmingSent(true);
    setConfirmSentError("");
    const confirmSentClient = appSupabase as unknown as {
      rpc: (
        fn: string,
        args: { p_customer_id: string; p_template_key: string },
      ) => Promise<{ data: unknown; error: { message: string } | null }>;
    };
    try {
      const { error: confirmError } = await confirmSentClient.rpc("staff_confirm_message_sent", {
        p_customer_id: sentConfirmation.customerId,
        p_template_key: sentConfirmation.templateKey,
      });
      if (confirmError) {
        setConfirmSentError(`Não consegui salvar: ${confirmError.message}`);
        return;
      }
      const sentAt = new Date().toISOString();
      setSentLogs((current) => [
        {
          id: crypto.randomUUID(),
          customer_id: sentConfirmation.customerId,
          template_key: sentConfirmation.templateKey,
          whatsapp_opened_at: sentAt,
          sent_at: sentAt,
        },
        ...current,
      ]);
      setMessageView("sent");
      setSentConfirmation(null);
      setNotice("Confirmado: você marcou a mensagem como enviada.");
    } catch (error) {
      setConfirmSentError(
        error instanceof Error ? error.message : "Falha inesperada ao salvar a confirmação.",
      );
    } finally {
      setConfirmingSent(false);
    }
  }

  return (
    <PanelFrame
      title="Mensagens"
      storeName={store?.name}
      blocked={Boolean(store && !store.entitled)}
      accessStatus={store?.subscription_status}
    >
      <PanelState loading={loading} error={error}>
        {!store ? (
          <p className="mt-6 rounded-xl bg-white p-5">Nenhuma loja disponível.</p>
        ) : (
          <>
            <section
              className={`mt-5 rounded-2xl border p-4 sm:flex sm:items-center sm:justify-between sm:gap-4 ${
                demoMode ? "border-amber-300 bg-amber-50" : "border-slate-200 bg-white"
              }`}
            >
              <div>
                <h2 className="font-bold text-[#14255c]">
                  {demoMode
                    ? "Demonstração ativa · 20 clientes de exemplo"
                    : "Quer ver como fica com clientes?"}
                </h2>
                <p className="mt-1 text-sm leading-5 text-slate-600">
                  {demoMode
                    ? "Estes dados são fictícios, não foram gravados na Barbearia Stella e não abrem o WhatsApp."
                    : "Abra uma prévia com 20 perfis fictícios cobrindo visitas, carimbos, prêmios e faixas de recuperação."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDemoMode((current) => !current);
                  setSegment("all");
                  setSelectedTemplateId("recommended");
                  setMessageView("queue");
                  setDemoPreview(null);
                }}
                className={`mt-3 min-h-11 shrink-0 rounded-xl px-4 font-bold sm:mt-0 ${
                  demoMode
                    ? "border border-slate-300 bg-white text-[#14255c]"
                    : "bg-[#14255c] text-white"
                }`}
              >
                {demoMode ? "Voltar aos clientes reais" : "Ver os 20 exemplos"}
              </button>
            </section>
            <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-bold text-[#14255c]">Mensagem certa para cada cliente</h2>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                O sistema sugere o texto pelo último carimbo. Clique para abrir o WhatsApp; o
                lojista revisa e envia.
              </p>
              <label className="mt-4 block text-sm font-semibold text-[#14255c]">
                Modelo
                <select
                  value={selectedTemplateId}
                  onChange={(event) => setSelectedTemplateId(event.target.value)}
                  className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4"
                >
                  <option value="recommended">Recomendação para cada cliente</option>
                  {templates.map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.name}
                      {template.category === "promotion" ? " · só autorizados" : ""}
                    </option>
                  ))}
                </select>
              </label>
              {chosenTemplate && (
                <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm leading-6 text-slate-700">
                  {messageFor(chosenTemplate, {
                    id: "preview",
                    fullName: "Ana Silva",
                    phone: "",
                    rewardName: "um corte grátis",
                    acceptedPromotions: true,
                    stampBalance: 3,
                    stampsRequired: 5,
                    rewardReady: false,
                    lastStampAt: new Date(
                      Date.now() -
                        (chosenTemplate.id === "miss-you"
                          ? 30
                          : chosenTemplate.id === "miss-you-60"
                            ? 60
                            : chosenTemplate.id === "miss-you-90"
                              ? 90
                              : 0) *
                          86_400_000,
                    ).toISOString(),
                  })}
                </p>
              )}
              {chosenTemplate && SEGMENT_BY_TEMPLATE[chosenTemplate.id] && (
                <p className="mt-2 text-xs text-slate-500">
                  Este modelo aparece apenas para clientes dentro da faixa de dias correspondente.
                </p>
              )}
              {selectedTemplateId === "recommended" && (
                <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
                  O modelo muda para cada cliente: agradecimento após carimbo, falta 1 carimbo,
                  prêmio disponível ou recuperação por faixa de tempo sem visita.
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTemplateName("");
                    setTemplateBody(PRESET_TEMPLATES[0]!.body);
                    setTemplateCategory("service");
                    setShowEditor(true);
                  }}
                  className="min-h-10 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-[#14255c]"
                >
                  Criar modelo
                </button>
                {chosenTemplate && !chosenTemplate.preset && (
                  <button
                    type="button"
                    onClick={() => removeTemplate(chosenTemplate.id)}
                    className="min-h-10 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-600"
                  >
                    Excluir modelo selecionado
                  </button>
                )}
              </div>
              {showEditor && (
                <div className="mt-4 rounded-xl border border-slate-200 p-4">
                  <label className="block text-sm font-semibold text-[#14255c]">
                    Nome do modelo
                    <input
                      value={templateName}
                      onChange={(event) => setTemplateName(event.target.value)}
                      maxLength={80}
                      placeholder="Ex.: Cliente faz tempo que não vem"
                      className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 px-3"
                    />
                  </label>
                  <label className="mt-3 block text-sm font-semibold text-[#14255c]">
                    Mensagem
                    <textarea
                      value={templateBody}
                      onChange={(event) => setTemplateBody(event.target.value)}
                      maxLength={1000}
                      rows={4}
                      className="mt-2 w-full rounded-xl border border-slate-300 p-3"
                    />
                  </label>
                  <p className="mt-2 text-xs text-slate-500">
                    Campos disponíveis: {"{nome}"}, {"{loja}"}, {"{carimbos}"}, {"{total}"},{" "}
                    {"{premio}"} e {"{dias}"}.
                  </p>
                  <label className="mt-3 flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={templateCategory === "promotion"}
                      onChange={(event) =>
                        setTemplateCategory(event.target.checked ? "promotion" : "service")
                      }
                      className="size-4"
                    />
                    É uma oferta ou mensagem promocional (só clientes autorizados)
                  </label>
                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={saveTemplate}
                      className="min-h-10 rounded-xl bg-[#14255c] px-4 text-sm font-bold text-white"
                    >
                      Salvar modelo
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowEditor(false)}
                      className="min-h-10 rounded-xl border border-slate-300 px-4 text-sm font-semibold"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
              <p className="mt-3 text-xs text-slate-500">
                Modelos personalizados ficam salvos neste navegador. As mensagens não são enviadas
                automaticamente.
              </p>
            </section>

            <div
              className="mt-5 flex gap-2 border-b border-slate-200"
              role="tablist"
              aria-label="Listas de mensagens"
            >
              <button
                type="button"
                role="tab"
                aria-selected={messageView === "queue"}
                onClick={() => setMessageView("queue")}
                className={`min-h-11 rounded-t-xl px-4 font-semibold ${
                  messageView === "queue"
                    ? "border-b-2 border-[#14255c] text-[#14255c]"
                    : "text-slate-600"
                }`}
              >
                Para chamar <span className="ml-1">{audience.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={messageView === "sent"}
                onClick={() => setMessageView("sent")}
                className={`min-h-11 rounded-t-xl px-4 font-semibold ${
                  messageView === "sent"
                    ? "border-b-2 border-[#14255c] text-[#14255c]"
                    : "text-slate-600"
                }`}
              >
                Enviadas <span className="ml-1">{visibleSentLogs.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={messageView === "waiting"}
                onClick={() => setMessageView("waiting")}
                className={`min-h-11 rounded-t-xl px-4 font-semibold ${
                  messageView === "waiting"
                    ? "border-b-2 border-[#14255c] text-[#14255c]"
                    : "text-slate-600"
                }`}
              >
                Aguardando <span className="ml-1">{waitingEntries.length}</span>
              </button>
            </div>

            {messageView === "queue" && (
              <section className="mt-5" aria-labelledby="message-audiences-title">
                <div className="mb-3">
                  <h2 id="message-audiences-title" className="text-lg font-bold text-[#14255c]">
                    Quem você quer chamar?
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Escolha uma situação para ver os clientes e a mensagem sugerida.
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {SEGMENTS.map((item) => {
                    const members = pendingCustomersForSegment(item.id);
                    const previewCustomer = members[0];
                    const previewTemplate = templates.find(
                      (template) => template.id === (item.templateId ?? "check-in"),
                    )!;
                    const active = segment === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSegment(item.id)}
                        className={`rounded-2xl border p-4 text-left transition ${
                          active
                            ? "border-[#14255c] bg-[#eef1fb] ring-1 ring-[#14255c]"
                            : "border-slate-200 bg-white hover:border-slate-400"
                        }`}
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#14255c]">{item.title}</span>
                          <span className="rounded-full bg-white px-3 py-1 text-sm font-bold text-[#14255c]">
                            {members.length}
                          </span>
                        </span>
                        <span className="mt-2 block text-sm leading-5 text-slate-600">
                          {item.description}
                        </span>
                        {previewCustomer && item.templateId && (
                          <span className="mt-3 block border-t border-slate-200 pt-3 text-xs leading-5 text-slate-600">
                            Exemplo: {messageFor(previewTemplate, previewCustomer)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {notice && (
              <p role="status" className="mt-4 rounded-xl bg-[#eef1fb] p-3 text-sm text-[#14255c]">
                {notice}
              </p>
            )}
            {loadError && (
              <p role="alert" className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                {loadError}
              </p>
            )}
            {messageView === "waiting" ? (
              <section className="mt-4" aria-labelledby="waiting-messages-title">
                <h2 id="waiting-messages-title" className="text-lg font-bold text-[#14255c]">
                  Próximas mensagens previstas
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  A data é calculada pelo último carimbo e respeita pelo menos 30 dias entre
                  contatos de recuperação.
                </p>
                {loadingRows ? (
                  <p className="mt-4 rounded-xl bg-white p-5 text-slate-600">
                    Calculando próximas datas…
                  </p>
                ) : waitingEntries.length > 0 ? (
                  <ul className="mt-3 grid gap-3">
                    {waitingEntries.map(({ customer, plan }) => {
                      const template =
                        plan.status === "waiting"
                          ? templates.find((item) => item.id === plan.templateId)
                          : null;
                      const daysUntil =
                        plan.status === "waiting"
                          ? Math.max(
                              0,
                              Math.ceil((Date.parse(plan.eligibleAt) - Date.now()) / 86_400_000),
                            )
                          : null;
                      return (
                        <li
                          key={customer.id}
                          className="rounded-2xl border border-slate-200 bg-white p-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <p className="font-bold text-[#14255c]">{customer.fullName}</p>
                              <p className="text-sm text-slate-600">
                                {customer.isDemo ? "Perfil de demonstração" : customer.phone}
                              </p>
                              <p className="mt-2 text-sm text-slate-700">
                                {plan.status === "waiting"
                                  ? `${template?.name ?? "Mensagem de retorno"} · prevista para ${new Date(plan.eligibleAt).toLocaleDateString("pt-BR")}`
                                  : "Sem novos lembretes nesta ausência. Uma nova visita inicia outra contagem."}
                              </p>
                              {plan.status === "waiting" && (
                                <p className="mt-1 text-xs text-slate-500">
                                  {daysUntil === 0
                                    ? "A próxima mensagem pode entrar na fila hoje."
                                    : `Faltam aproximadamente ${daysUntil} dia(s). Um novo carimbo reinicia a contagem.`}
                                </p>
                              )}
                            </div>
                            {plan.status === "complete" ? (
                              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                                Aguardando nova visita
                              </span>
                            ) : (
                              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
                                Em espera
                              </span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="mt-4 rounded-2xl bg-white p-5 text-slate-600">
                    Não há mensagens futuras previstas. Os próximos carimbos e mudanças no cartão
                    atualizarão a fila.
                  </p>
                )}
              </section>
            ) : messageView === "sent" ? (
              <section className="mt-4" aria-labelledby="sent-messages-title">
                <h2 id="sent-messages-title" className="text-lg font-bold text-[#14255c]">
                  Mensagens enviadas
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Histórico das mensagens que o lojista confirmou como enviadas.
                </p>
                {loadingRows ? (
                  <p className="mt-4 rounded-xl bg-white p-5 text-slate-600">
                    Carregando histórico…
                  </p>
                ) : visibleSentLogs.length > 0 ? (
                  <ul className="mt-3 grid gap-3">
                    {visibleSentLogs.map((log) => {
                      const customer = rows.find((row) => row.id === log.customer_id);
                      const templateId = log.template_key.startsWith("promotion:")
                        ? log.template_key.slice("promotion:".length)
                        : log.template_key;
                      const template = templates.find((item) => item.id === templateId);
                      return (
                        <li
                          key={log.id}
                          className="rounded-2xl border border-slate-200 bg-white p-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <p className="font-bold text-[#14255c]">
                                {customer?.fullName ?? "Cliente"}
                              </p>
                              <p className="text-sm text-slate-600">
                                {customer?.phone ?? "Contato não disponível"}
                              </p>
                              <p className="mt-2 text-xs text-slate-500">
                                Enviada em {new Date(log.sent_at).toLocaleString("pt-BR")}
                              </p>
                            </div>
                            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                              Enviada · {template?.name ?? "Modelo removido"}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="mt-4 rounded-2xl bg-white p-5 text-slate-600">
                    Ainda não há mensagens confirmadas como enviadas.
                  </p>
                )}
              </section>
            ) : loadingRows ? (
              <p className="mt-5 rounded-xl bg-white p-5 text-slate-600">Carregando clientes…</p>
            ) : (
              <>
                <p className="mt-4 text-sm text-slate-600">{audience.length} cliente(s)</p>
                <ul className="mt-3 grid gap-3">
                  {audience.map((customer) => {
                    const actual = templateFor(customer);
                    const age = daysSince(customer.lastStampAt);
                    const activity =
                      age === null
                        ? "Nenhum carimbo registrado"
                        : age === 0
                          ? "Último carimbo hoje"
                          : age === 1
                            ? "Último carimbo ontem"
                            : `Último carimbo há ${age} dias`;
                    return (
                      <li
                        key={customer.id}
                        className="rounded-2xl border border-slate-200 bg-white p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="font-bold text-[#14255c]">{customer.fullName}</p>
                            <p className="text-sm text-slate-600">
                              {customer.isDemo ? "Perfil de demonstração" : customer.phone}
                            </p>
                            <p className="mt-2 text-xs text-slate-500">{activity}</p>
                            {customer.stampsRequired > 0 && (
                              <p className="mt-1 text-xs text-slate-500">
                                {customer.stampBalance}/{customer.stampsRequired} carimbos
                              </p>
                            )}
                          </div>
                          <div className="flex flex-col items-start gap-2 sm:items-end">
                            <span className="rounded-full bg-[#eef1fb] px-3 py-1 text-xs font-semibold text-[#14255c]">
                              {actual.name}
                            </span>
                            {actual.category === "promotion" && !customer.acceptedPromotions ? (
                              <span className="text-xs text-slate-500">
                                Sem autorização para ofertas
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void openMessage(customer)}
                                className="min-h-11 rounded-xl bg-[#14255c] px-4 font-bold text-white"
                              >
                                {customer.isDemo ? "Ver prévia da mensagem" : "Abrir WhatsApp"}
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm leading-6 text-slate-700">
                          {messageFor(actual, customer)}
                        </p>
                      </li>
                    );
                  })}
                </ul>
                {audience.length === 0 && !loadError && (
                  <p className="mt-5 rounded-2xl bg-white p-5 text-slate-600">
                    {chosenTemplate?.category === "promotion"
                      ? "Nenhum cliente autorizou receber ofertas pelo WhatsApp."
                      : waitingEntries.length > 0
                        ? `Nenhuma mensagem para enviar agora. ${waitingEntries.length} cliente(s) aguardam a próxima data; veja a aba Aguardando.`
                        : "Fila em dia. Um novo carimbo ou uma futura faixa de retorno pode criar outra sugestão."}
                  </p>
                )}
              </>
            )}
            {sentConfirmation && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
                role="presentation"
                onMouseDown={(event) => {
                  if (event.target === event.currentTarget) setSentConfirmation(null);
                }}
              >
                <section
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="sent-confirmation-title"
                  className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
                >
                  <h2 id="sent-confirmation-title" className="text-xl font-bold text-[#14255c]">
                    Você enviou a mensagem?
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    Modelo: <strong>{sentConfirmation.templateName}</strong>. Volte do WhatsApp e
                    confirme para registrar no histórico.
                  </p>
                  {sentConfirmation.logStatus === "pending" && (
                    <p
                      role="status"
                      className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900"
                    >
                      Preparando confirmação…
                    </p>
                  )}
                  {sentConfirmation.logStatus === "failed" && (
                    <p
                      role="alert"
                      className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900"
                    >
                      Não consegui registrar a abertura. A migração de mensagens do Supabase precisa
                      ser aplicada para salvar o envio.
                    </p>
                  )}
                  {confirmSentError && (
                    <p
                      role="alert"
                      className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900"
                    >
                      {confirmSentError}
                    </p>
                  )}
                  <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={() => setSentConfirmation(null)}
                      className="min-h-11 rounded-xl border border-slate-300 px-4 font-semibold text-[#14255c]"
                    >
                      Ainda não
                    </button>
                    <button
                      type="button"
                      disabled={sentConfirmation.logStatus !== "ready" || confirmingSent}
                      onClick={() => void confirmMessageSent()}
                      className="min-h-11 rounded-xl bg-emerald-700 px-4 font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {confirmingSent ? "Salvando…" : "Sim, enviei"}
                    </button>
                  </div>
                </section>
              </div>
            )}
            {demoPreview && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
                role="presentation"
                onMouseDown={(event) => {
                  if (event.target === event.currentTarget) setDemoPreview(null);
                }}
              >
                <section
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="demo-preview-title"
                  className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
                >
                  <h2 id="demo-preview-title" className="text-xl font-bold text-[#14255c]">
                    Prévia para {demoPreview.name}
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    Exemplo fictício. Nada será enviado e nenhum histórico será alterado.
                  </p>
                  <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-700">
                    {demoPreview.message}
                  </p>
                  <div className="mt-5 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setDemoPreview(null)}
                      className="min-h-11 rounded-xl bg-[#14255c] px-4 font-bold text-white"
                    >
                      Fechar prévia
                    </button>
                  </div>
                </section>
              </div>
            )}
          </>
        )}
      </PanelState>
    </PanelFrame>
  );
}

function MessagesPage() {
  return <MessageEditorPage />;
}
