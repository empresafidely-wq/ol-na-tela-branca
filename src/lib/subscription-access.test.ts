import { describe, expect, it } from "vitest";
import { hasStoreEntitlement, subscriptionBlockReason } from "./subscription-access";

const NOW = Date.parse("2026-12-30T12:00:00.000Z");

describe("store plan access", () => {
  it("allows an unexpired trial and blocks an expired trial", () => {
    expect(
      hasStoreEntitlement({ status: "trial", trialEndsAt: "2026-12-31T12:00:00.000Z" }, NOW),
    ).toBe(true);
    expect(
      hasStoreEntitlement({ status: "trial", trialEndsAt: "2026-12-29T12:00:00.000Z" }, NOW),
    ).toBe(false);
  });

  it("allows an active plan only through the paid period", () => {
    expect(
      hasStoreEntitlement(
        { status: "active", currentPeriodEndsAt: "2026-12-31T12:00:00.000Z" },
        NOW,
      ),
    ).toBe(true);
    expect(
      hasStoreEntitlement(
        { status: "active", currentPeriodEndsAt: "2026-12-29T12:00:00.000Z" },
        NOW,
      ),
    ).toBe(false);
  });

  it("blocks missing and non-entitled subscriptions with a useful gate reason", () => {
    expect(hasStoreEntitlement(null, NOW)).toBe(false);
    expect(hasStoreEntitlement({ status: "past_due" }, NOW)).toBe(false);
    expect(subscriptionBlockReason(null)).toBe("missing");
    expect(subscriptionBlockReason({ status: "trial" })).toBe("trial");
    expect(subscriptionBlockReason({ status: "cancelled" })).toBe("cancelled");
  });
});
