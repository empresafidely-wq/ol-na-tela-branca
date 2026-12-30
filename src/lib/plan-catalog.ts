export const TRIAL_CUSTOMER_LIMIT = 100;

export const PAID_PLANS = {
  base: { key: "base", name: "Essencial", monthlyPrice: 19.9, maxCustomers: 100 },
  pro: { key: "pro", name: "Crescer", monthlyPrice: 39.9, maxCustomers: 250 },
  business: { key: "business", name: "Destaque", monthlyPrice: 59.9, maxCustomers: 500 },
} as const;

export type PaidPlanKey = keyof typeof PAID_PLANS;

export function getPlanDetails(planKey: string | null | undefined) {
  if (planKey && planKey in PAID_PLANS) return PAID_PLANS[planKey as PaidPlanKey];
  return {
    key: "trial" as const,
    name: "Teste grátis",
    monthlyPrice: 0,
    maxCustomers: TRIAL_CUSTOMER_LIMIT,
  };
}
