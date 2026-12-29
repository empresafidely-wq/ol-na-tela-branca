export type MessageCategory = "service" | "promotion";

export type MessageTemplate = {
  id: string;
  name: string;
  body: string;
  category: MessageCategory;
  preset?: boolean;
};

export type MessageCustomerState = {
  stampBalance: number;
  stampsRequired: number;
  rewardReady: boolean;
  lastStampAt: string | null;
};

export type MessageSendRecord = {
  customerId: string;
  templateKey: string;
  sentAt: string;
};

export type RecoveryPlan =
  | { status: "none" | "priority" | "complete" }
  | {
      status: "waiting" | "ready";
      templateId: "miss-you" | "miss-you-60" | "miss-you-90";
      eligibleAt: string;
    };

export function wasMessageSentForTrigger(
  customerId: string,
  templateKey: string,
  triggerAt: string | null | undefined,
  sentMessages: readonly MessageSendRecord[],
) {
  if (!triggerAt) return false;
  const triggerTimestamp = Date.parse(triggerAt);
  if (!Number.isFinite(triggerTimestamp)) return false;
  return sentMessages.some(
    (message) =>
      message.customerId === customerId &&
      message.templateKey === templateKey &&
      Date.parse(message.sentAt) >= triggerTimestamp,
  );
}

export function recoveryPlanFor(
  customer: MessageCustomerState & { id: string; cycleStartedAt?: string | null },
  sentMessages: readonly MessageSendRecord[],
  now = Date.now(),
): RecoveryPlan {
  const priorityTemplateId = customer.rewardReady
    ? "reward-ready"
    : customer.stampsRequired > 0 && customer.stampsRequired - customer.stampBalance === 1
      ? "one-left"
      : null;
  if (
    priorityTemplateId &&
    !wasMessageSentForTrigger(
      customer.id,
      priorityTemplateId,
      customer.cycleStartedAt,
      sentMessages,
    )
  ) {
    return { status: "priority" };
  }

  if (!customer.lastStampAt) return { status: "none" };
  const lastStampTimestamp = Date.parse(customer.lastStampAt);
  if (!Number.isFinite(lastStampTimestamp)) return { status: "none" };

  const inactivityMessages = sentMessages.filter(
    (message) =>
      message.customerId === customer.id &&
      !message.templateKey.startsWith("promotion:") &&
      Number.isFinite(Date.parse(message.sentAt)) &&
      Date.parse(message.sentAt) >= lastStampTimestamp,
  );
  const recoveryStages = ["miss-you", "miss-you-60", "miss-you-90"] as const;
  const sentStages = inactivityMessages
    .map((message) =>
      recoveryStages.indexOf(message.templateKey as (typeof recoveryStages)[number]),
    )
    .filter((stage) => stage >= 0);
  const highestSentStage = sentStages.length > 0 ? Math.max(...sentStages) + 1 : 0;
  if (highestSentStage === 3) return { status: "complete" };

  const inactiveDays = daysSince(customer.lastStampAt, now) ?? 0;
  const currentAgeStage = inactiveDays >= 90 ? 3 : inactiveDays >= 60 ? 2 : 1;
  const nextStage = Math.max(currentAgeStage, highestSentStage + 1);
  const templateId = recoveryStages[nextStage - 1];
  if (!templateId) return { status: "complete" };

  const day = 86_400_000;
  const inactivityThreshold = lastStampTimestamp + nextStage * 30 * day;
  const mostRecentServiceMessage = inactivityMessages.reduce(
    (latest, message) => Math.max(latest, Date.parse(message.sentAt)),
    Number.NEGATIVE_INFINITY,
  );
  const minimumGap = Number.isFinite(mostRecentServiceMessage)
    ? mostRecentServiceMessage + 30 * day
    : Number.NEGATIVE_INFINITY;
  const eligibleAt = new Date(Math.max(inactivityThreshold, minimumGap)).toISOString();
  return Date.parse(eligibleAt) <= now
    ? { status: "ready", templateId, eligibleAt }
    : { status: "waiting", templateId, eligibleAt };
}

export const PRESET_TEMPLATES: MessageTemplate[] = [
  {
    id: "check-in",
    name: "Agradecer a visita",
    body: "Oi, {nome}! Obrigado pela visita à {loja}. Seu cartão está com {carimbos}/{total} carimbos. Até a próxima!",
    category: "service",
    preset: true,
  },
  {
    id: "one-left",
    name: "Falta 1 carimbo",
    body: "Oi, {nome}! Falta só um carimbo para liberar {premio}. Quando quiser, esperamos você na {loja}!",
    category: "service",
    preset: true,
  },
  {
    id: "reward-ready",
    name: "Prêmio disponível",
    body: "Oi, {nome}! Seu prêmio {premio} já está disponível na {loja}. Mostre seu cartão no balcão para resgatar.",
    category: "service",
    preset: true,
  },
  {
    id: "miss-you",
    name: "Sentimos sua falta · 30 a 59 dias",
    body: "Oi, {nome}! Faz {dias} dias que você não aparece na {loja}. Sentimos sua falta 😊 Seu cartão está com {carimbos}/{total} carimbos. Quando quiser voltar, vamos adorar receber você!",
    category: "service",
    preset: true,
  },
  {
    id: "miss-you-60",
    name: "Saudade · 60 a 89 dias",
    body: "Oi, {nome}! Já faz {dias} dias desde sua última visita à {loja} e a gente está com saudade 😊 Seu cartão continua com {carimbos}/{total} carimbos. Quando quiser voltar, estaremos esperando você!",
    category: "service",
    preset: true,
  },
  {
    id: "miss-you-90",
    name: "Faz tempo · 90 dias ou mais",
    body: "Oi, {nome}! Faz {dias} dias que você não vem à {loja}. Seu cartão continua aqui, com {carimbos}/{total} carimbos. Se quiser retomar, é só aparecer. Vamos gostar de ver você de novo!",
    category: "service",
    preset: true,
  },
  {
    id: "progress",
    name: "Continuar o cartão",
    body: "Oi, {nome}! Seu cartão na {loja} está com {carimbos}/{total} carimbos. Obrigado por voltar e conte com a gente!",
    category: "service",
    preset: true,
  },
  {
    id: "welcome",
    name: "Boas-vindas",
    body: "Oi, {nome}! Seu cartão da {loja} está pronto. Na próxima visita, mostre seu cartão para receber o primeiro carimbo.",
    category: "service",
    preset: true,
  },
  {
    id: "promotion",
    name: "Promoção · só com autorização",
    body: "Oi, {nome}! Temos uma novidade na {loja}: [escreva a oferta]. Se quiser, passe por aqui para conferir.",
    category: "promotion",
    preset: true,
  },
];

export function daysSince(date: string | null, now = Date.now()) {
  if (!date) return null;
  const timestamp = Date.parse(date);
  if (!Number.isFinite(timestamp)) return null;
  return Math.max(0, Math.floor((now - timestamp) / 86_400_000));
}

export function recommendationFor(customer: MessageCustomerState, now = Date.now()) {
  if (customer.rewardReady) return "reward-ready";
  if (customer.stampsRequired > 0 && customer.stampsRequired - customer.stampBalance === 1)
    return "one-left";
  const inactiveDays = daysSince(customer.lastStampAt, now);
  if (inactiveDays === null) return "welcome";
  if (inactiveDays >= 90) return "miss-you-90";
  if (inactiveDays >= 60) return "miss-you-60";
  if (inactiveDays !== null && inactiveDays >= 30) return "miss-you";
  if (inactiveDays !== null && inactiveDays <= 1) return "check-in";
  return "progress";
}

export function renderMessage(
  body: string,
  values: {
    name: string;
    store: string;
    stamps: number;
    total: number;
    reward: string;
    days: number | null;
  },
) {
  const tokens: Record<string, string> = {
    "{nome}": values.name,
    "{loja}": values.store,
    "{carimbos}": String(values.stamps),
    "{total}": String(values.total),
    "{premio}": values.reward,
    "{dias}": String(values.days ?? 0),
  };
  return body.replace(
    /\{nome\}|\{loja\}|\{carimbos\}|\{total\}|\{premio\}|\{dias\}/g,
    (token) => tokens[token] ?? token,
  );
}
