import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  customerServerConfigured,
  customerServiceKey,
  requestLimitKey,
} from "@/lib/customer-config";
import { normalizeCustomerPhone } from "@/lib/customer-phone";

type JsonObject = Record<string, unknown>;

class RequestRateLimitedError extends Error {}

const cardRegistrationSchema = z.object({
  slug: z.string().min(1).max(100),
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(30),
  privacyAccepted: z.literal(true),
  promotionsAccepted: z.boolean(),
});
const cardSlugSchema = z.object({ slug: z.string().min(1).max(100) });
const recoverySchema = z.object({
  slug: z.string().min(1).max(100),
  phone: z.string().trim().min(8).max(30),
});
const accessTokenSchema = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/i) });

function configured() {
  return customerServerConfigured();
}

function bytesHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function randomToken() {
  return bytesHex(crypto.getRandomValues(new Uint8Array(32)));
}

async function hash(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return `\\x${bytesHex(new Uint8Array(digest))}`;
}

function cookieName(slug: string) {
  return `carimbou_${slug.replace(/[^a-z0-9-]/gi, "_")}`;
}

function readCookie(name: string) {
  const header = getRequest().headers.get("cookie") ?? "";
  const part = header
    .split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${name}=`));
  return part ? decodeURIComponent(part.slice(name.length + 1)) : null;
}

function setCustomerCookie(slug: string, token: string) {
  const secure = process.env["NODE_ENV"] === "production" ? "; Secure" : "";
  setResponseHeader(
    "Set-Cookie",
    `${cookieName(slug)}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=34560000${secure}`,
  );
  setResponseHeader("Referrer-Policy", "no-referrer");
}

function createServiceFetch(serverKey: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
    );
    if (init?.headers) {
      new Headers(init.headers).forEach((value, key) => headers.set(key, value));
    }

    // Supabase's new secret keys are opaque API keys, not JWTs. The default
    // client would send them as Bearer tokens, which makes RPC calls fail.
    if (
      (serverKey.startsWith("sb_secret_") || serverKey.startsWith("sb_publishable_")) &&
      headers.get("Authorization") === `Bearer ${serverKey}`
    ) {
      headers.delete("Authorization");
    }
    headers.set("apikey", serverKey);
    return fetch(input, { ...init, headers });
  };
}

async function serviceClient(): Promise<SupabaseClient | null> {
  if (!configured()) return null;
  const url = process.env["SUPABASE_URL"];
  const serverKey = customerServiceKey();
  if (!url || !serverKey) return null;
  const { createClient } = await import("@supabase/supabase-js");
  return createClient(url, serverKey, {
    global: { fetch: createServiceFetch(serverKey) },
    auth: { persistSession: false, autoRefreshToken: false },
  }) as unknown as SupabaseClient;
}

async function consumeLimit(
  client: NonNullable<Awaited<ReturnType<typeof serviceClient>>>,
  scope: string,
  value: string,
  maximum: number,
  seconds: number,
) {
  const request = getRequest();
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const keyHash = await hash(requestLimitKey(scope, ip, value));
  const { data, error } = await client.rpc("consume_request_limit", {
    p_scope: scope,
    p_key_hash: keyHash,
    p_max_requests: maximum,
    p_window_seconds: seconds,
  });
  if (error) throw new Error("Não foi possível validar o limite de tentativas.");
  if (data !== true) throw new RequestRateLimitedError();
}

export const getPublicStore = createServerFn({ method: "GET" })
  .validator((data: unknown) => cardSlugSchema.parse(data))
  .handler(async ({ data }) => {
    if (!process.env["SUPABASE_URL"] || !process.env["SUPABASE_PUBLISHABLE_KEY"]) {
      return { configured: false as const, store: null };
    }
    const { supabasePublic } = await import("@/integrations/supabase/client.server");
    const { data: store, error } = await (supabasePublic as unknown as SupabaseClient).rpc(
      "public_store_card",
      { p_slug: data.slug },
    );
    // PostgREST returns table-valued RPCs as arrays, even when the slug matches one row.
    const storeRow = Array.isArray(store) ? store[0] : store;
    return {
      configured: true as const,
      store: (error || !storeRow ? null : storeRow) as {
        store_name: string;
        store_slug: string;
        brand_color: string;
        logo_url: string | null;
        reward_name: string;
        stamps_required: number;
      } | null,
    };
  });

export const registerCustomer = createServerFn({ method: "POST" })
  .validator((data: unknown) => cardRegistrationSchema.parse(data))
  .handler(async ({ data }) => {
    const client = await serviceClient();
    if (!client) return { configured: false as const, status: "disabled" as const };
    const phone = normalizeCustomerPhone(data.phone);
    // Do not rate-limit public card creation: repeated signup attempts are needed
    // when customers correct their name or phone, and exhausted counters blocked
    // legitimate tests. Recovery remains rate-limited separately below.
    const token = randomToken();
    const { data: result, error } = await client.rpc("customer_register", {
      p_store_slug: data.slug,
      p_full_name: data.fullName,
      p_phone_e164: phone,
      p_privacy_version: "2026-12-29",
      p_promotions_opt_in: data.promotionsAccepted,
      p_session_hash: await hash(token),
    });
    if (error) {
      console.error("customer_register RPC failed", {
        code: error.code,
        message: error.message,
      });
      return {
        configured: true as const,
        status: "error" as const,
        message:
          error.message.includes("limite de") && error.message.includes("clientes do plano")
            ? error.message
            : "Não foi possível criar o cartão. Confira os dados ou fale com a loja.",
      };
    }
    if ((result as JsonObject | null)?.["status"] === "unavailable")
      return {
        configured: true as const,
        status: "error" as const,
        message: "O cartão desta loja não está disponível. Fale com a loja.",
      };
    if ((result as JsonObject | null)?.["status"] === "existing")
      return { configured: true as const, status: "existing" as const };
    setCustomerCookie(data.slug, token);
    return { configured: true as const, status: "created" as const };
  });

export const getCustomerCard = createServerFn({ method: "GET" })
  .validator((data: unknown) => cardSlugSchema.parse(data))
  .handler(async ({ data }) => {
    const client = await serviceClient();
    if (!client) return { configured: false as const, card: null };
    const token = readCookie(cookieName(data.slug));
    if (!token) return { configured: true as const, card: null };
    const { data: card, error } = await client.rpc("customer_card_snapshot", {
      p_session_hash: await hash(token),
    });
    if (!error && card) setCustomerCookie(data.slug, token);
    return { configured: true as const, card: error ? null : card };
  });

export const requestCustomerStamp = createServerFn({ method: "POST" })
  .validator((data: unknown) => z.object({ slug: z.string().min(1).max(100) }).parse(data))
  .handler(async ({ data }) => {
    const client = await serviceClient();
    if (!client) return { configured: false as const };
    const token = readCookie(cookieName(data.slug));
    if (!token)
      return {
        configured: true as const,
        error: "Este aparelho não tem acesso. Recupere o cartão com a loja.",
      };
    const sessionHash = await hash(token);
    const { error: expireError } = await client.rpc("customer_expire_stamp_requests", {
      p_session_hash: sessionHash,
    });
    if (expireError) {
      return {
        configured: true as const,
        requestId: null,
        error: expireError.message,
      };
    }
    const { data: requestId, error } = await client.rpc("customer_request_stamp", {
      p_session_hash: sessionHash,
      p_request_id: crypto.randomUUID(),
    });
    return {
      configured: true as const,
      requestId: error ? null : requestId,
      error: error?.message ?? null,
    };
  });

export const createCustomerPersonalLink = createServerFn({ method: "POST" })
  .validator((data: unknown) => cardSlugSchema.parse(data))
  .handler(async ({ data }) => {
    const client = await serviceClient();
    if (!client) return { configured: false as const, token: null, phone: null };
    const token = readCookie(cookieName(data.slug));
    if (!token) return { configured: true as const, token: null, phone: null };
    const { data: result, error } = await client.rpc("customer_create_personal_link", {
      p_session_hash: await hash(token),
    });
    if (error || !result) return { configured: true as const, token: null, phone: null };
    const value = result as JsonObject;
    return {
      configured: true as const,
      token: String(value["token"] ?? ""),
      phone: String(value["phone_e164"] ?? ""),
    };
  });

export const requestCustomerRecovery = createServerFn({ method: "POST" })
  .validator((data: unknown) => recoverySchema.parse(data))
  .handler(async ({ data }) => {
    const client = await serviceClient();
    if (!client) return { configured: false as const };
    const phone = normalizeCustomerPhone(data.phone);
    try {
      // A new key version clears counters accumulated during earlier troubleshooting
      // while keeping a practical limit for future recovery requests.
      await consumeLimit(client, "recovery-ip", phone, 30, 3600);
      await consumeLimit(client, "recovery-phone", phone, 10, 3600);
    } catch (error) {
      if (error instanceof RequestRateLimitedError)
        return { configured: true as const, sent: false, reason: "rate-limited" as const };
      throw error;
    }
    const code = String(crypto.getRandomValues(new Uint8Array(1))[0]! % 100).padStart(2, "0");
    const pendingToken = randomToken();
    const { error } = await client.rpc("customer_request_recovery", {
      p_store_slug: data.slug,
      p_phone_e164: phone,
      p_verification_code: code,
      p_pending_session_token_hash: await hash(pendingToken),
    });
    if (error)
      return { configured: true as const, sent: false, reason: "store-unavailable" as const };
    setCustomerCookie(data.slug, pendingToken);
    return { configured: true as const, sent: true, code, reason: null };
  });

export const redeemPersonalLink = createServerFn({ method: "POST" })
  .validator((data: unknown) => accessTokenSchema.parse(data))
  .handler(async ({ data }) => {
    const client = await serviceClient();
    if (!client) return { configured: false as const, card: null, slug: null };
    const sessionToken = randomToken();
    const { data: card, error } = await client.rpc("customer_redeem_personal_link", {
      p_token_hash: await hash(data.token),
      p_session_token_hash: await hash(sessionToken),
    });
    if (error || !card) return { configured: true as const, card: null, slug: null };
    const slug = String(((card as JsonObject)["store"] as JsonObject)["slug"]);
    setCustomerCookie(slug, sessionToken);
    return { configured: true as const, card, slug };
  });
