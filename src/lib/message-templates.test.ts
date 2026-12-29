import { describe, expect, it } from "vitest";
import {
  daysSince,
  recommendationFor,
  recoveryPlanFor,
  renderMessage,
  wasMessageSentForTrigger,
} from "@/lib/message-templates";

describe("message recommendations", () => {
  const now = Date.parse("2026-12-29T12:00:00.000Z");

  it("uses the latest stamp date to identify 30-day inactivity", () => {
    expect(daysSince("2026-11-29T12:00:00.000Z", now)).toBe(30);
    expect(
      recommendationFor(
        {
          stampBalance: 2,
          stampsRequired: 5,
          rewardReady: false,
          lastStampAt: "2026-11-29T12:00:00.000Z",
        },
        now,
      ),
    ).toBe("miss-you");
  });

  it("moves inactive customers into the 60-day and 90-day recovery stages", () => {
    const customer = {
      stampBalance: 2,
      stampsRequired: 5,
      rewardReady: false,
      lastStampAt: "2026-10-30T12:00:00.000Z",
    };
    expect(recommendationFor(customer, now)).toBe("miss-you-60");
    expect(recommendationFor({ ...customer, lastStampAt: "2026-09-30T12:00:00.000Z" }, now)).toBe(
      "miss-you-90",
    );
  });

  it("prioritizes a ready reward and the one-stamp milestone", () => {
    expect(
      recommendationFor({
        stampBalance: 5,
        stampsRequired: 5,
        rewardReady: true,
        lastStampAt: null,
      }),
    ).toBe("reward-ready");
    expect(
      recommendationFor({
        stampBalance: 4,
        stampsRequired: 5,
        rewardReady: false,
        lastStampAt: null,
      }),
    ).toBe("one-left");
  });

  it("does not call a returning customer with an existing visit a first-time customer", () => {
    expect(
      recommendationFor(
        {
          stampBalance: 0,
          stampsRequired: 5,
          rewardReady: false,
          lastStampAt: "2026-12-19T12:00:00.000Z",
        },
        now,
      ),
    ).toBe("progress");
  });

  it("fills message tokens for the selected customer", () => {
    expect(
      renderMessage("Oi {nome}, {carimbos}/{total} na {loja}; faltam {dias} dias.", {
        name: "Ana",
        store: "Loja Azul",
        stamps: 3,
        total: 5,
        reward: "um corte",
        days: 31,
      }),
    ).toBe("Oi Ana, 3/5 na Loja Azul; faltam 31 dias.");
  });

  it("hides a confirmed message for the same trigger and allows it after a new visit", () => {
    const sentMessages = [
      {
        customerId: "customer-1",
        templateKey: "miss-you",
        sentAt: "2026-12-01T12:00:00.000Z",
      },
    ];
    expect(
      wasMessageSentForTrigger("customer-1", "miss-you", "2026-11-01T12:00:00.000Z", sentMessages),
    ).toBe(true);
    expect(
      wasMessageSentForTrigger("customer-1", "miss-you", "2026-12-10T12:00:00.000Z", sentMessages),
    ).toBe(false);
  });

  it("waits 30 days between recovery messages even when an age band changes sooner", () => {
    const plan = recoveryPlanFor(
      {
        id: "customer-1",
        stampBalance: 2,
        stampsRequired: 5,
        rewardReady: false,
        lastStampAt: "2026-10-31T12:00:00.000Z",
      },
      [
        {
          customerId: "customer-1",
          templateKey: "miss-you",
          sentAt: "2026-12-28T12:00:00.000Z",
        },
      ],
      now,
    );
    expect(plan).toEqual({
      status: "waiting",
      templateId: "miss-you-60",
      eligibleAt: "2027-01-27T12:00:00.000Z",
    });
  });

  it("starts a fresh inactivity episode after a new stamp", () => {
    const plan = recoveryPlanFor(
      {
        id: "customer-1",
        stampBalance: 3,
        stampsRequired: 5,
        rewardReady: false,
        lastStampAt: "2026-12-29T12:00:00.000Z",
      },
      [
        {
          customerId: "customer-1",
          templateKey: "miss-you",
          sentAt: "2026-12-28T12:00:00.000Z",
        },
      ],
      now,
    );
    expect(plan).toEqual({
      status: "waiting",
      templateId: "miss-you",
      eligibleAt: "2027-01-28T12:00:00.000Z",
    });
  });

  it("stops automatic recovery after the 90-day message in the same absence", () => {
    expect(
      recoveryPlanFor(
        {
          id: "customer-1",
          stampBalance: 2,
          stampsRequired: 5,
          rewardReady: false,
          lastStampAt: "2026-09-01T12:00:00.000Z",
        },
        [
          {
            customerId: "customer-1",
            templateKey: "miss-you-90",
            sentAt: "2026-12-01T12:00:00.000Z",
          },
        ],
        now,
      ),
    ).toEqual({ status: "complete" });
  });
});
