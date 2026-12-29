import { describe, expect, it } from "vitest";
import {
  customerServerConfigured,
  customerServiceKey,
  requestLimitKey,
} from "@/lib/customer-config";

describe("customer server configuration", () => {
  it("accepts the existing KEYSUP secret name without exposing it to the browser", () => {
    const env = {
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "public-test-key",
      KEYSUP: "server-only-test-key",
    };

    expect(customerServerConfigured(env)).toBe(true);
    expect(customerServiceKey(env)).toBe("server-only-test-key");
  });

  it("prefers the explicit KEYSUP secret over a provider-managed service key", () => {
    const env = {
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "public-test-key",
      SUPABASE_SERVICE_ROLE_KEY: "provider-managed-key",
      KEYSUP: "connected-project-secret-key",
    };

    expect(customerServiceKey(env)).toBe("connected-project-secret-key");
  });

  it("keeps public customer actions disabled when no server secret is present", () => {
    const env = {
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "public-test-key",
    };

    expect(customerServerConfigured(env)).toBe(false);
    expect(customerServiceKey(env)).toBeUndefined();
  });

  it("opens fresh signup and recovery limit windows after earlier test attempts", () => {
    expect(requestLimitKey("customer-ip", "203.0.113.4", "+5511999999999")).toBe(
      "customer-signup-v2:203.0.113.4",
    );
    expect(requestLimitKey("customer-phone", "203.0.113.4", "+5511999999999")).toBe(
      "customer-signup-v2:+5511999999999",
    );
    expect(requestLimitKey("recovery-phone", "203.0.113.4", "+5511999999999")).toBe(
      "customer-recovery-v2:+5511999999999",
    );
    expect(requestLimitKey("recovery-ip", "203.0.113.4", "+5511999999999")).toBe(
      "customer-recovery-v2:203.0.113.4",
    );
  });
});
