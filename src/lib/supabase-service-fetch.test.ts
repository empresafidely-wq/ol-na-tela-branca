import { createClient } from "@supabase/supabase-js";
import { afterEach, expect, it, vi } from "vitest";
import { createServiceFetch } from "@/lib/supabase-service-fetch";

afterEach(() => vi.unstubAllGlobals());

async function sentHeaders(key: string) {
  const send = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => Response.json([]));
  vi.stubGlobal("fetch", send);
  const client = createClient("https://example.supabase.co", key, {
    global: { fetch: createServiceFetch(key) },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  await client.from("platform_admins").select("email");
  return new Headers(send.mock.calls[0]?.[1]?.headers);
}

it("sends a modern secret key only as apikey, never as a Bearer token", async () => {
  const headers = await sentHeaders("sb_secret_test");
  expect(headers.get("apikey")).toBe("sb_secret_test");
  expect(headers.get("Authorization")).toBeNull();
});

it("keeps the Bearer header for a legacy JWT service key", async () => {
  const headers = await sentHeaders("aaa.bbb.ccc");
  expect(headers.get("Authorization")).toBe("Bearer aaa.bbb.ccc");
});
