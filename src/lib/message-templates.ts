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
    name: "Sentimos sua falta · 30 dias",
    body: "Oi, {nome}! Faz {dias} dias que não vemos você na {loja}. Seu cartão está com {carimbos}/{total} carimbos. Vamos continuar?",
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
