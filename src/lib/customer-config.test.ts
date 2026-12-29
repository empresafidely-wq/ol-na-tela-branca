import { describe, expect, it } from "vitest";
import { customerServerConfigured, customerServiceKey } from "@/lib/customer-config";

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

  it("keeps public customer actions disabled when no server secret is present", () => {
    const env = {
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "public-test-key",
    };

    expect(customerServerConfigured(env)).toBe(false);
    expect(customerServiceKey(env)).toBeUndefined();
  });
});
