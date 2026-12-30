export type SubscriptionAccessState = {
  status: string | null | undefined;
  trialEndsAt?: string | null;
  currentPeriodEndsAt?: string | null;
};

export function hasStoreEntitlement(
  subscription: SubscriptionAccessState | null | undefined,
  now = Date.now(),
) {
  if (!subscription) return false;
  if (subscription.status === "trial")
    return Boolean(subscription.trialEndsAt && Date.parse(subscription.trialEndsAt) > now);
  if (subscription.status === "active")
    return !subscription.currentPeriodEndsAt || Date.parse(subscription.currentPeriodEndsAt) > now;
  return false;
}

export function subscriptionBlockReason(subscription: SubscriptionAccessState | null | undefined) {
  if (!subscription) return "missing";
  if (subscription.status === "trial") return "trial";
  if (subscription.status === "active") return "expired";
  return subscription.status ?? "missing";
}
