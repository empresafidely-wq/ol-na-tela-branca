import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createServiceFetch } from "@/lib/supabase-service-fetch";

export const getOptionalFeatureStatus = createServerFn({ method: "GET" }).handler(() => ({
  publicSupabaseConfigured: Boolean(
    process.env["SUPABASE_URL"] && process.env["SUPABASE_PUBLISHABLE_KEY"],
  ),
  teamInviteEnabled: Boolean(
    process.env["SUPABASE_URL"] &&
    process.env["SUPABASE_PUBLISHABLE_KEY"] &&
    (process.env["CARIMBOU_SUPABASE_SECRET_KEY"] ?? process.env["SUPABASE_SERVICE_ROLE_KEY"]),
  ),
  mercadoPagoConfigured: Boolean(
    process.env["MERCADOPAGO_ACCESS_TOKEN"] &&
    process.env["MERCADOPAGO_WEBHOOK_SECRET"] &&
    process.env["SUPABASE_URL"] &&
    (process.env["CARIMBOU_SUPABASE_SECRET_KEY"] ?? process.env["SUPABASE_SERVICE_ROLE_KEY"]),
  ),
}));

export const inviteStaff = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z
      .object({
        storeId: z.string().uuid(),
        email: z.string().email().max(254),
        accessToken: z.string().min(20),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const url = process.env["SUPABASE_URL"];
    const publicKey = process.env["SUPABASE_PUBLISHABLE_KEY"];
    const serviceKey =
      process.env["CARIMBOU_SUPABASE_SECRET_KEY"] ?? process.env["SUPABASE_SERVICE_ROLE_KEY"];
    if (!url || !publicKey || !serviceKey) return { enabled: false as const };
    const { createClient } = await import("@supabase/supabase-js");
    const caller = createClient(url, publicKey, {
      global: { headers: { Authorization: `Bearer ${data.accessToken}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    }) as unknown as SupabaseClient;
    const { data: userData, error: authError } = await caller.auth.getUser(data.accessToken);
    if (authError || !userData.user)
      return {
        enabled: true as const,
        success: false as const,
        message: "Entre novamente para convidar a equipe.",
      };
    const { data: owner } = await caller
      .from("store_members")
      .select("id")
      .eq("store_id", data.storeId)
      .eq("user_id", userData.user.id)
      .eq("role", "owner")
      .eq("status", "active")
      .maybeSingle();
    if (!owner)
      return {
        enabled: true as const,
        success: false as const,
        message: "Somente o dono pode convidar atendentes.",
      };
    const admin = createClient(url, serviceKey, {
      global: { fetch: createServiceFetch(serviceKey) },
      auth: { persistSession: false, autoRefreshToken: false },
    }) as unknown as SupabaseClient;
    const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(
      data.email.trim().toLowerCase(),
    );
    if (inviteError || !invited.user)
      return {
        enabled: true as const,
        success: false as const,
        message: "Não foi possível enviar o convite. Confira o envio de e-mail do Supabase.",
      };
    const { data: existing } = await admin
      .from("store_members")
      .select("id,status")
      .eq("store_id", data.storeId)
      .eq("user_id", invited.user.id)
      .maybeSingle();
    if (existing?.status === "active") return { enabled: true as const, success: true as const };
    const { error: insertError } = existing
      ? await admin
          .from("store_members")
          .update({ invited_email: data.email.trim().toLowerCase(), status: "invited" })
          .eq("id", existing.id)
      : await admin.from("store_members").insert({
          store_id: data.storeId,
          user_id: invited.user.id,
          invited_email: data.email.trim().toLowerCase(),
          role: "staff",
          status: "invited",
        });
    if (insertError)
      return {
        enabled: true as const,
        success: false as const,
        message:
          "O convite foi enviado, mas o acesso ainda não foi registrado. Confira a equipe antes de reenviar.",
      };
    return { enabled: true as const, success: true as const };
  });
