import { describe, expect, it } from "vitest";
import { normalizeCustomerPhone } from "@/lib/customer-phone";

describe("normalizeCustomerPhone", () => {
  it("normalizes common Brazilian mobile and landline formats", () => {
    expect(normalizeCustomerPhone("(11) 99999-9999")).toBe("+5511999999999");
    expect(normalizeCustomerPhone("11 3333-4444")).toBe("+551133334444");
    expect(normalizeCustomerPhone("+55 (11) 99999-9999")).toBe("+5511999999999");
  });

  it("does not mistake DDD 55 for the country code", () => {
    expect(normalizeCustomerPhone("55 99999-9999")).toBe("+5555999999999");
    expect(normalizeCustomerPhone("55 3333-4444")).toBe("+555533334444");
  });

  it("rejects numbers without a valid Brazilian DDD length", () => {
    expect(() => normalizeCustomerPhone("99999-9999")).toThrow("Digite o WhatsApp com DDD.");
  });
});
