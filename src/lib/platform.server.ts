import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { PAID_PLANS } from "@/lib/plan-catalog";
import { createServiceFetch } from "@/lib/supabase-service-fetch";

const accessSchema = z.object({ accessToken: z.string().min(20) });
const storeUpdateSchema = accessSchema.extend({
  storeId: z.string().uuid(),
  name: z.string().trim().min(2).max(80),
  trialDays: z.number().int().min(1).max(90).optional(),
});
const settingsSchema = accessSchema.extend({ trialDays: z.number().int().min(1).max(90) });
const activePlanEndDateSchema = accessSchema.extend({
  currentPeriodEndsAt: z.string().datetime({ offset: true }),
});
const checkoutSchema = accessSchema.extend({
  storeId: z.string().uuid(),
  method: z.enum(["pix", "card"]),
  planKey: z.enum(["base", "pro", "business"]),
});
const cancelSubscriptionSchema = accessSchema.extend({ storeId: z.string().uuid() });
const deleteStoresSchema = accessSchema.extend({
  storeIds: z.array(z.string().uuid()).min(1).max(100),
});

type AdminIdentity = { id: string; email: string };
type StoreDashboardRow = {
  id: string;
  name: string;
  slug: string;
  business_type: string;
  owner_id: string;
  created_at: string;
};
type SubscriptionRow = {
  store_id: string;
  plan_key: string;
  status: string;
  trial_ends_at: string | null;
  current_period_ends_at: string | null;
  payment_method: string | null;
};
type StoreCustomerCountRow = { store_id: string; customer_count: number | string };

function saoPauloDateKey(value: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(value);
}

function supabaseUrl() {
  return process.env["SUPABASE_URL"] ?? import.meta.env.VITE_SUPABASE_URL;
}

function publishableKey() {
  return process.env["SUPABASE_PUBLISHABLE_KEY"] ?? import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
}

function serviceKey() {
  return (
    process.env["CARIMBOU_SUPABASE_SECRET_KEY"] ??
    process.env["KEYSUP"] ??
    process.env["SUPABASE_SERVICE_ROLE_KEY"]
  );
}

function addOneMonth(from = new Date()) {
  const result = new Date(from);
  const originalDay = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + 1);
  const lastDayOfTargetMonth = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
  ).getUTCDate();
  result.setUTCDate(Math.min(originalDay, lastDayOfTargetMonth));
  return result;
}
async function clients(accessToken: string) {
  const url = supabaseUrl();
  const publicKey = publishableKey();
  const key = serviceKey();
  if (!url || !publicKey || !key) return null;
  const { createClient } = await import("@supabase/supabase-js");
  const caller = createClient(url, publicKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  }) as unknown as SupabaseClient;
  const { data, error } = await caller.auth.getUser(accessToken);
  const email = data.user?.email?.trim().toLowerCase();
  if (error || !data.user || !email) return null;
  const admin = createClient(url, key, {
    global: { fetch: createServiceFetch(key) },
    auth: { persistSession: false, autoRefreshToken: false },
  }) as unknown as SupabaseClient;
  return { caller, admin, identity: { id: data.user.id, email } satisfies AdminIdentity };
}

type AdminContext = NonNullable<Awaited<ReturnType<typeof clients>>>;
type PlatformAdminCheck =
  | { context: AdminContext }
  | {
      context: null;
      reason: "configuration_or_session" | "admin_lookup_failed" | "not_authorized";
      lookupIssue?: "invalid_key" | "table_missing" | "permission_denied" | "query_failed";
    };

async function requirePlatformAdmin(accessToken: string): Promise<PlatformAdminCheck> {
  const context = await clients(accessToken);
  if (!context) return { context: null, reason: "configuration_or_session" };
  const { data, error } = await context.admin
    .from("platform_admins")
    .select("email")
    .eq("email", context.identity.email)
    .eq("active", true)
    .maybeSingle();
  if (error) {
    const message = error.message.toLowerCase();
    const lookupIssue = message.includes("invalid api key")
      ? "invalid_key"
      : error.code === "42P01" || message.includes("could not find the table")
        ? "table_missing"
        : error.code === "42501" || error.code === "PGRST301" || error.code === "PGRST302"
          ? "permission_denied"
          : "query_failed";
    return { context: null, reason: "admin_lookup_failed", lookupIssue };
  }
  if (!data) return { context: null, reason: "not_authorized" };
  return { context };
}

export const loadAdminDashboard = createServerFn({ method: "GET" })
  .validator((data: unknown) => accessSchema.parse(data))
  .handler(async ({ data }) => {
    const authorization = await requirePlatformAdmin(data.accessToken);
    if (!authorization.context)
      return {
        authorized: false as const,
        configured: Boolean(supabaseUrl() && publishableKey() && serviceKey()),
        reason: authorization.reason,
        lookupIssue: authorization.lookupIssue,
      };
    const { admin, identity } = authorization.context;
    const startOfMonth = new Date();
    startOfMonth.setUTCDate(1);
    startOfMonth.setUTCHours(0, 0, 0, 0);
    const [storesResult, subscriptionsResult, settingsResult, paymentsResult, allUsersResult] =
      await Promise.all([
        admin
          .from("stores")
          .select("id,name,slug,business_type,owner_id,created_at")
          .order("created_at", { ascending: false })
          .limit(1000),
        admin
          .from("subscriptions")
          .select("store_id,plan_key,status,trial_ends_at,current_period_ends_at,payment_method"),
        admin
          .from("platform_settings")
          .select("trial_days,monthly_price")
          .eq("id", true)
          .maybeSingle(),
        admin
          .from("platform_payments")
          .select("amount")
          .eq("status", "approved")
          .gte("paid_at", startOfMonth.toISOString()),
        admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      ]);
    if (
      storesResult.error ||
      subscriptionsResult.error ||
      settingsResult.error ||
      paymentsResult.error
    )
      return {
        authorized: true as const,
        error: "Não foi possível carregar os dados administrativos.",
      };

    const stores = (storesResult.data ?? []) as StoreDashboardRow[];
    const subscriptions = (subscriptionsResult.data ?? []) as SubscriptionRow[];
    const { data: customerCountsData, error: customerCountsError } = await admin.rpc(
      "platform_admin_store_customer_counts",
      { p_store_ids: stores.map((store) => store.id) },
    );
    if (customerCountsError)
      return {
        authorized: true as const,
        error: "Não foi possível carregar a quantidade de clientes por loja.",
      };
    const customerCounts = new Map(
      ((customerCountsData ?? []) as StoreCustomerCountRow[]).map((row) => [
        row.store_id,
        Number(row.customer_count),
      ]),
    );
    const byStore = new Map(
      subscriptions.map((subscription) => [subscription.store_id, subscription]),
    );
    const authUsers = allUsersResult.data?.users ?? [];
    const usersById = new Map(authUsers.map((user) => [user.id, user]));
    const userEmails = new Map(authUsers.map((user) => [user.id, user.email ?? ""]));
    const userWhatsapps = new Map(
      authUsers.map((user) => [
        user.id,
        typeof user.user_metadata?.["whatsapp"] === "string" ? user.user_metadata["whatsapp"] : "",
      ]),
    );
    const todayInSaoPaulo = saoPauloDateKey(new Date());
    const activeStoreIds = stores
      .filter((store) => {
        const subscription = byStore.get(store.id);
        if (!subscription) return false;
        return (
          (subscription.status === "active" &&
            (!subscription.current_period_ends_at ||
              Date.parse(subscription.current_period_ends_at) > Date.now())) ||
          (subscription.status === "trial" &&
            Boolean(subscription.trial_ends_at) &&
            Date.parse(subscription.trial_ends_at!) > Date.now())
        );
      })
      .map((store) => store.id);
    let activeCustomers = 0;
    if (activeStoreIds.length) {
      const { count } = await admin
        .from("customers")
        .select("id", { count: "exact", head: true })
        .in("store_id", activeStoreIds);
      activeCustomers = count ?? 0;
    }

    const receivedThisMonth = (paymentsResult.data ?? []).reduce(
      (sum: number, payment: { amount: number | string }) => sum + Number(payment.amount),
      0,
    );
    return {
      authorized: true as const,
      adminEmail: identity.email,
      settings: {
        trialDays: Number(settingsResult.data?.trial_days ?? 7),
        monthlyPrice: Number(settingsResult.data?.monthly_price ?? 19.9),
      },
      metrics: {
        stores: stores.length,
        storesLoggedInToday: stores.filter((store) => {
          const lastSignInAt = usersById.get(store.owner_id)?.last_sign_in_at;
          return lastSignInAt ? saoPauloDateKey(new Date(lastSignInAt)) === todayInSaoPaulo : false;
        }).length,
        trial: subscriptions.filter(
          (subscription) =>
            subscription.status === "trial" &&
            Boolean(subscription.trial_ends_at) &&
            Date.parse(subscription.trial_ends_at!) > Date.now(),
        ).length,
        paid: subscriptions.filter(
          (subscription) =>
            subscription.status === "active" &&
            (!subscription.current_period_ends_at ||
              Date.parse(subscription.current_period_ends_at) > Date.now()),
        ).length,
        activeSubscriptions: subscriptions.filter(
          (subscription) => subscription.status === "active",
        ).length,
        planDateTargets: subscriptions.filter((subscription) =>
          ["active", "trial"].includes(subscription.status),
        ).length,
        activeCustomers,
        receivedThisMonth,
      },
      stores: stores.map((store) => {
        const subscription = byStore.get(store.id);
        const ownerLastSignInAt = usersById.get(store.owner_id)?.last_sign_in_at ?? null;
        const trialExpired =
          subscription?.status === "trial" &&
          Boolean(subscription.trial_ends_at) &&
          Date.parse(subscription.trial_ends_at!) <= Date.now();
        const paidExpired =
          subscription?.status === "active" &&
          Boolean(subscription.current_period_ends_at) &&
          Date.parse(subscription.current_period_ends_at!) <= Date.now();
        return {
          ...store,
          ownerEmail: userEmails.get(store.owner_id) ?? "",
          ownerWhatsApp: userWhatsapps.get(store.owner_id) ?? "",
          ownerLastSignInAt,
          ownerLoggedInToday: ownerLastSignInAt
            ? saoPauloDateKey(new Date(ownerLastSignInAt)) === todayInSaoPaulo
            : false,
          customerCount: customerCounts.get(store.id) ?? 0,
          subscription: subscription
            ? {
                ...subscription,
                status: trialExpired || paidExpired ? "expired" : subscription.status,
              }
            : null,
        };
      }),
    };
  });

export const savePlatformTrialDays = createServerFn({ method: "POST" })
  .validator((data: unknown) => settingsSchema.parse(data))
  .handler(async ({ data }) => {
    const authorization = await requirePlatformAdmin(data.accessToken);
    if (!authorization.context)
      return { success: false as const, message: "Acesso administrativo negado." };
    const { error } = await authorization.context.admin.from("platform_settings").upsert({
      id: true,
      trial_days: data.trialDays,
      updated_at: new Date().toISOString(),
    });
    if (error)
      return { success: false as const, message: "Não foi possível salvar os dias de teste." };
    return { success: true as const };
  });

export const updateActivePlanEndDates = createServerFn({ method: "POST" })
  .validator((data: unknown) => activePlanEndDateSchema.parse(data))
  .handler(async ({ data }) => {
    const authorization = await requirePlatformAdmin(data.accessToken);
    if (!authorization.context)
      return { success: false as const, message: "Acesso administrativo negado." };

    const admin = authorization.context.admin;
    const [paidResult, trialResult] = await Promise.all([
      admin
        .from("subscriptions")
        .update({
          current_period_ends_at: data.currentPeriodEndsAt,
          updated_at: new Date().toISOString(),
        })
        .eq("status", "active")
        .select("store_id"),
      admin
        .from("subscriptions")
        .update({
          trial_ends_at: data.currentPeriodEndsAt,
          updated_at: new Date().toISOString(),
        })
        .eq("status", "trial")
        .select("store_id"),
    ]);

    if (paidResult.error || trialResult.error)
      return {
        success: false as const,
        message: "Não foi possível atualizar as datas dos planos ativos.",
      };
    return {
      success: true as const,
      updatedCount: (paidResult.data?.length ?? 0) + (trialResult.data?.length ?? 0),
    };
  });

export const updatePlatformStore = createServerFn({ method: "POST" })
  .validator((data: unknown) => storeUpdateSchema.parse(data))
  .handler(async ({ data }) => {
    const authorization = await requirePlatformAdmin(data.accessToken);
    if (!authorization.context)
      return { success: false as const, message: "Acesso administrativo negado." };
    const { admin } = authorization.context;
    if (data.trialDays !== undefined) {
      const { data: subscription, error: subscriptionError } = await admin
        .from("subscriptions")
        .select("status,trial_ends_at,current_period_ends_at")
        .eq("store_id", data.storeId)
        .maybeSingle();
      const canAdjustTrial =
        subscription?.status === "expired" ||
        (subscription?.status === "trial" &&
          Boolean(subscription.trial_ends_at) &&
          Date.parse(subscription.trial_ends_at!) <= Date.now()) ||
        (subscription?.status === "active" &&
          Boolean(subscription.current_period_ends_at) &&
          Date.parse(subscription.current_period_ends_at!) <= Date.now());
      if (subscriptionError || !canAdjustTrial)
        return {
          success: false as const,
          message: "O teste só pode ser ajustado para lojas em período grátis ou expirado.",
        };
    }
    const { error: storeError } = await admin
      .from("stores")
      .update({ name: data.name.trim(), updated_at: new Date().toISOString() })
      .eq("id", data.storeId);
    if (storeError) return { success: false as const, message: "Não foi possível salvar o nome." };
    if (data.trialDays !== undefined) {
      const { error } = await admin
        .from("subscriptions")
        .update({
          plan_key: "trial",
          status: "trial",
          trial_ends_at: new Date(Date.now() + data.trialDays * 86_400_000).toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("store_id", data.storeId);
      if (error) return { success: false as const, message: "Não foi possível ajustar o teste." };
    }
    return { success: true as const };
  });

export const deletePlatformStores = createServerFn({ method: "POST" })
  .validator((data: unknown) => deleteStoresSchema.parse(data))
  .handler(async ({ data }) => {
    const authorization = await requirePlatformAdmin(data.accessToken);
    if (!authorization.context)
      return { success: false as const, message: "Acesso administrativo negado." };

    const admin = authorization.context.admin;
    const mpToken = process.env["MERCADOPAGO_ACCESS_TOKEN"];
    const deletedIds: string[] = [];
    const failed: { storeId: string; message: string }[] = [];
    for (const storeId of [...new Set(data.storeIds)]) {
      const [
        { data: subscription, error: subscriptionError },
        { data: pending, error: paymentError },
      ] = await Promise.all([
        admin
          .from("subscriptions")
          .select("mercadopago_preapproval_id,status")
          .eq("store_id", storeId)
          .maybeSingle(),
        admin
          .from("platform_payments")
          .select("provider_payment_id")
          .eq("store_id", storeId)
          .eq("status", "pending"),
      ]);
      if (subscriptionError || paymentError) {
        failed.push({ storeId, message: "Não consegui verificar cobranças e assinatura." });
        continue;
      }

      const preapprovalId = subscription?.mercadopago_preapproval_id;
      const shouldCancelPreapproval = Boolean(
        preapprovalId && !["cancelled", "expired"].includes(subscription?.status ?? ""),
      );
      if ((shouldCancelPreapproval || (pending?.length ?? 0) > 0) && !mpToken) {
        failed.push({ storeId, message: "Configure o Mercado Pago antes de excluir esta loja." });
        continue;
      }

      let cancellationFailed = false;
      if (shouldCancelPreapproval && preapprovalId && mpToken) {
        const response = await fetch(
          `https://api.mercadopago.com/preapproval/${encodeURIComponent(preapprovalId)}`,
          {
            method: "PUT",
            headers: { Authorization: `Bearer ${mpToken}`, "Content-Type": "application/json" },
            body: JSON.stringify({ status: "cancelled" }),
          },
        );
        if (!response.ok) {
          failed.push({
            storeId,
            message: "Não consegui cancelar a assinatura recorrente no Mercado Pago.",
          });
          cancellationFailed = true;
        }
      }
      if (cancellationFailed) continue;

      for (const payment of pending ?? []) {
        if (!mpToken) {
          cancellationFailed = true;
          break;
        }
        const response = await fetch(
          `https://api.mercadopago.com/v1/payments/${encodeURIComponent(payment.provider_payment_id)}`,
          {
            method: "PUT",
            headers: { Authorization: `Bearer ${mpToken}`, "Content-Type": "application/json" },
            body: JSON.stringify({ status: "cancelled" }),
          },
        );
        if (!response.ok) {
          failed.push({ storeId, message: "Não consegui cancelar uma cobrança Pix pendente." });
          cancellationFailed = true;
          break;
        }
        const { error } = await admin
          .from("platform_payments")
          .update({ status: "cancelled", updated_at: new Date().toISOString() })
          .eq("provider_payment_id", payment.provider_payment_id)
          .eq("status", "pending");
        if (error) {
          failed.push({
            storeId,
            message: "O Pix foi cancelado, mas não consegui atualizar o histórico.",
          });
          cancellationFailed = true;
          break;
        }
      }
      if (cancellationFailed) continue;

      const { data: deleted, error: deleteError } = await admin
        .from("stores")
        .delete()
        .eq("id", storeId)
        .select("id")
        .maybeSingle();
      if (deleteError) {
        failed.push({
          storeId,
          message: `O banco recusou a exclusão (${deleteError.code ?? "sem código"}): ${deleteError.message}`,
        });
        continue;
      }
      if (!deleted) {
        failed.push({
          storeId,
          message:
            "O banco não retornou a loja excluída. Ela pode já ter sido removida ou o ID não corresponde a uma loja acessível.",
        });
        continue;
      }
      deletedIds.push(storeId);
    }

    return {
      success: failed.length === 0,
      deletedIds,
      failed,
      message:
        failed.length === 0
          ? `${deletedIds.length} loja(s) removida(s). O login do responsável e o histórico financeiro foram preservados.`
          : `${deletedIds.length} loja(s) removida(s); ${failed.length} não foram excluídas porque uma cobrança/assinatura não pôde ser cancelada ou validada.`,
    } as const;
  });

export const getBillingAvailability = createServerFn({ method: "GET" }).handler(() => ({
  mercadopagoEnabled: Boolean(
    process.env["MERCADOPAGO_ACCESS_TOKEN"] &&
    process.env["MERCADOPAGO_WEBHOOK_SECRET"] &&
    supabaseUrl() &&
    publishableKey() &&
    serviceKey(),
  ),
}));

export const createMerchantCheckout = createServerFn({ method: "POST" })
  .validator((data: unknown) => checkoutSchema.parse(data))
  .handler(async ({ data }) => {
    const context = await clients(data.accessToken);
    const mpToken = process.env["MERCADOPAGO_ACCESS_TOKEN"];
    const webhookSecret = process.env["MERCADOPAGO_WEBHOOK_SECRET"];
    if (!context) return { success: false as const, message: "Entre novamente para continuar." };
    if (!mpToken || !webhookSecret)
      return {
        success: false as const,
        configured: false as const,
        message: "Pagamento ainda não configurado. A loja segue no período grátis.",
      };
    const { data: owner } = await context.caller
      .from("store_members")
      .select("id")
      .eq("store_id", data.storeId)
      .eq("user_id", context.identity.id)
      .eq("role", "owner")
      .eq("status", "active")
      .maybeSingle();
    if (!owner)
      return { success: false as const, message: "Somente o dono da loja pode contratar o plano." };

    const selectedPlan = PAID_PLANS[data.planKey];
    const amount = selectedPlan.monthlyPrice;
    const origin = new URL(getRequest().url).origin;
    const notificationUrl = `${origin}/api/mercadopago/webhook`;
    const idempotency = crypto.randomUUID();
    const externalReference = `carimbou:${data.storeId}:${crypto.randomUUID()}`;
    const { data: currentSubscription } = await context.admin
      .from("subscriptions")
      .select("plan_key,status,trial_ends_at,mercadopago_preapproval_id,payment_method")
      .eq("store_id", data.storeId)
      .maybeSingle();
    const { data: pendingPix } = await context.admin
      .from("platform_payments")
      .select("provider_payment_id,plan_key,pix_qr_code,pix_qr_code_base64,expires_at")
      .eq("store_id", data.storeId)
      .eq("payment_method", "pix")
      .eq("status", "pending")
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (data.method === "card") {
      if (pendingPix?.provider_payment_id) {
        const cancelPixResponse = await fetch(
          `https://api.mercadopago.com/v1/payments/${encodeURIComponent(pendingPix.provider_payment_id)}`,
          {
            method: "PUT",
            headers: {
              Authorization: `Bearer ${mpToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ status: "cancelled" }),
          },
        );
        if (!cancelPixResponse.ok)
          return {
            success: false as const,
            message:
              "Não consegui cancelar o Pix pendente. Pague esse código ou tente trocar para cartão novamente em instantes.",
          };
        const { error: cancelPixSaveError } = await context.admin
          .from("platform_payments")
          .update({ status: "cancelled", updated_at: new Date().toISOString() })
          .eq("provider_payment_id", pendingPix.provider_payment_id)
          .eq("status", "pending");
        if (cancelPixSaveError)
          return {
            success: false as const,
            message:
              "O Pix foi cancelado, mas não consegui atualizar o painel. Recarregue a página antes de tentar o cartão.",
          };
      }
      if (currentSubscription?.mercadopago_preapproval_id) {
        const existingResponse = await fetch(
          `https://api.mercadopago.com/preapproval/${encodeURIComponent(currentSubscription.mercadopago_preapproval_id)}`,
          { headers: { Authorization: `Bearer ${mpToken}` } },
        );
        if (existingResponse.ok) {
          const existing = (await existingResponse.json()) as {
            status?: string;
            init_point?: string;
            auto_recurring?: {
              transaction_amount?: number;
              frequency?: number;
              frequency_type?: string;
              currency_id?: string;
            };
          };
          const amountAlreadySelected =
            Math.round(Number(existing.auto_recurring?.transaction_amount ?? 0) * 100) ===
            Math.round(amount * 100);
          if (existing.status === "authorized" && currentSubscription.status === "active") {
            if (amountAlreadySelected && currentSubscription.plan_key === data.planKey)
              return { success: true as const, method: "already-active" as const };
            const updateResponse = await fetch(
              `https://api.mercadopago.com/preapproval/${encodeURIComponent(currentSubscription.mercadopago_preapproval_id)}`,
              {
                method: "PUT",
                headers: {
                  Authorization: `Bearer ${mpToken}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  reason: `Fidely · plano ${selectedPlan.name}`,
                  auto_recurring: {
                    frequency: existing.auto_recurring?.frequency ?? 1,
                    frequency_type: existing.auto_recurring?.frequency_type ?? "months",
                    transaction_amount: amount,
                    currency_id: existing.auto_recurring?.currency_id ?? "BRL",
                  },
                }),
              },
            );
            if (!updateResponse.ok)
              return {
                success: false as const,
                message:
                  "O Mercado Pago não confirmou a troca de plano. Nenhuma alteração foi salva.",
              };
            const { error } = await context.admin
              .from("subscriptions")
              .update({ plan_key: data.planKey, updated_at: new Date().toISOString() })
              .eq("store_id", data.storeId);
            if (error)
              return {
                success: false as const,
                message: "Não consegui atualizar o plano no painel.",
              };
            return { success: true as const, method: "updated" as const };
          }
          if (existing.status === "pending" && existing.init_point) {
            if (!amountAlreadySelected) {
              const updateResponse = await fetch(
                `https://api.mercadopago.com/preapproval/${encodeURIComponent(currentSubscription.mercadopago_preapproval_id)}`,
                {
                  method: "PUT",
                  headers: {
                    Authorization: `Bearer ${mpToken}`,
                    "Content-Type": "application/json",
                  },
                  body: JSON.stringify({
                    reason: `Fidely · plano ${selectedPlan.name}`,
                    auto_recurring: {
                      frequency: existing.auto_recurring?.frequency ?? 1,
                      frequency_type: existing.auto_recurring?.frequency_type ?? "months",
                      transaction_amount: amount,
                      currency_id: existing.auto_recurring?.currency_id ?? "BRL",
                    },
                  }),
                },
              );
              if (!updateResponse.ok)
                return {
                  success: false as const,
                  message: "Não foi possível atualizar a cobrança pendente no Mercado Pago.",
                };
              await context.admin
                .from("subscriptions")
                .update({ plan_key: data.planKey, updated_at: new Date().toISOString() })
                .eq("store_id", data.storeId);
            }
            return {
              success: true as const,
              method: "card" as const,
              checkoutUrl: existing.init_point,
            };
          }
        }
      }
      const remainingTrialDays = currentSubscription?.trial_ends_at
        ? Math.max(
            0,
            Math.ceil((Date.parse(currentSubscription.trial_ends_at) - Date.now()) / 86_400_000),
          )
        : 0;
      const autoRecurring: Record<string, unknown> = {
        frequency: 1,
        frequency_type: "months",
        transaction_amount: amount,
        currency_id: "BRL",
      };
      if (remainingTrialDays > 0)
        autoRecurring["free_trial"] = { frequency: remainingTrialDays, frequency_type: "days" };
      const response = await fetch("https://api.mercadopago.com/preapproval", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${mpToken}`,
          "Content-Type": "application/json",
          "X-Idempotency-Key": idempotency,
        },
        body: JSON.stringify({
          reason: `Fidely · plano ${selectedPlan.name}`,
          external_reference: externalReference,
          payer_email: context.identity.email,
          back_url: `${origin}/planos?pagamento=retorno`,
          notification_url: notificationUrl,
          auto_recurring: autoRecurring,
          status: "pending",
        }),
      });
      const payload = (await response.json()) as { id?: string; init_point?: string };
      if (!response.ok || !payload.init_point || !payload.id)
        return {
          success: false as const,
          message: "O Mercado Pago não conseguiu iniciar a assinatura.",
        };
      const { error } = await context.admin
        .from("subscriptions")
        .update({
          plan_key: data.planKey,
          payment_provider: "mercadopago",
          payment_method: "card",
          mercadopago_preapproval_id: payload.id,
          mercadopago_external_reference: externalReference,
          updated_at: new Date().toISOString(),
        })
        .eq("store_id", data.storeId);
      if (error)
        return {
          success: false as const,
          message: "A assinatura foi iniciada, mas não consegui salvá-la no painel.",
        };
      return { success: true as const, method: "card" as const, checkoutUrl: payload.init_point };
    }

    if (currentSubscription?.status === "active" && currentSubscription.payment_method === "card")
      return {
        success: false as const,
        message:
          "A assinatura no cartão está ativa. Para trocar para Pix, cancele a renovação no Mercado Pago primeiro.",
      };

    if (pendingPix && pendingPix.plan_key !== data.planKey)
      return {
        success: false as const,
        message:
          "Já existe um Pix pendente de outro plano. Pague ou aguarde esse código expirar antes de escolher outro.",
      };
    if (pendingPix?.pix_qr_code && pendingPix.expires_at)
      return {
        success: true as const,
        method: "pix" as const,
        qrCode: pendingPix.pix_qr_code,
        qrCodeBase64: pendingPix.pix_qr_code_base64 ?? null,
        ticketUrl: null,
        expiresAt: pendingPix.expires_at,
      };

    const expiration = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const response = await fetch("https://api.mercadopago.com/v1/payments", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${mpToken}`,
        "Content-Type": "application/json",
        "X-Idempotency-Key": idempotency,
      },
      body: JSON.stringify({
        transaction_amount: amount,
        description: `Fidely · plano ${selectedPlan.name}`,
        payment_method_id: "pix",
        external_reference: externalReference,
        notification_url: notificationUrl,
        date_of_expiration: expiration,
        payer: { email: context.identity.email },
      }),
    });
    const payload = (await response.json()) as {
      id?: number;
      status?: string;
      point_of_interaction?: {
        transaction_data?: { qr_code?: string; qr_code_base64?: string; ticket_url?: string };
      };
    };
    const transaction = payload.point_of_interaction?.transaction_data;
    if (!response.ok || !payload.id || !transaction?.qr_code)
      return { success: false as const, message: "Não foi possível gerar o Pix agora." };
    const { error: paymentError } = await context.admin.from("platform_payments").upsert(
      {
        store_id: data.storeId,
        provider: "mercadopago",
        provider_payment_id: String(payload.id),
        external_reference: externalReference,
        amount,
        plan_key: data.planKey,
        currency: "BRL",
        payment_method: "pix",
        status: payload.status === "approved" ? "approved" : "pending",
        pix_qr_code: transaction.qr_code,
        pix_qr_code_base64: transaction.qr_code_base64 ?? null,
        expires_at: expiration,
        paid_at: payload.status === "approved" ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "provider_payment_id" },
    );
    if (paymentError)
      return {
        success: false as const,
        message: "O Pix foi gerado, mas não consegui registrar a cobrança.",
      };
    return {
      success: true as const,
      method: "pix" as const,
      qrCode: transaction.qr_code,
      qrCodeBase64: transaction.qr_code_base64 ?? null,
      ticketUrl: transaction.ticket_url ?? null,
      expiresAt: expiration,
    };
  });

export const cancelMerchantSubscription = createServerFn({ method: "POST" })
  .validator((data: unknown) => cancelSubscriptionSchema.parse(data))
  .handler(async ({ data }) => {
    const context = await clients(data.accessToken);
    const mpToken = process.env["MERCADOPAGO_ACCESS_TOKEN"];
    if (!context) return { success: false as const, message: "Entre novamente para continuar." };
    if (!mpToken)
      return { success: false as const, message: "Pagamentos ainda não estão configurados." };
    const { data: owner } = await context.caller
      .from("store_members")
      .select("id")
      .eq("store_id", data.storeId)
      .eq("user_id", context.identity.id)
      .eq("role", "owner")
      .eq("status", "active")
      .maybeSingle();
    if (!owner)
      return { success: false as const, message: "Somente o dono da loja pode cancelar o plano." };
    const { data: subscription, error } = await context.admin
      .from("subscriptions")
      .select("status,current_period_ends_at,mercadopago_preapproval_id")
      .eq("store_id", data.storeId)
      .maybeSingle();
    if (error || !subscription?.mercadopago_preapproval_id)
      return {
        success: false as const,
        message: "Não encontrei uma assinatura de cartão ativa para cancelar.",
      };
    if (subscription.status === "cancelled")
      return { success: true as const, accessUntil: subscription.current_period_ends_at };

    const response = await fetch(
      `https://api.mercadopago.com/preapproval/${encodeURIComponent(subscription.mercadopago_preapproval_id)}`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${mpToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: "cancelled" }),
      },
    );
    if (!response.ok)
      return {
        success: false as const,
        message: "O Mercado Pago não confirmou o cancelamento. Seu plano continua como está.",
      };

    const hasPaidAccess = Boolean(
      subscription.status === "active" &&
      subscription.current_period_ends_at &&
      Date.parse(subscription.current_period_ends_at) > Date.now(),
    );
    const { error: updateError } = await context.admin
      .from("subscriptions")
      .update({
        status: hasPaidAccess ? "active" : "cancelled",
        cancel_at_period_end: hasPaidAccess,
        updated_at: new Date().toISOString(),
      })
      .eq("store_id", data.storeId);
    if (updateError)
      return {
        success: false as const,
        message: "O Mercado Pago cancelou a renovação, mas não consegui atualizar o painel.",
      };
    return {
      success: true as const,
      accessUntil: hasPaidAccess ? subscription.current_period_ends_at : null,
    };
  });

function safeEqualHex(left: string, right: string) {
  if (!/^[a-f0-9]+$/i.test(left) || !/^[a-f0-9]+$/i.test(right) || left.length !== right.length)
    return false;
  let difference = 0;
  for (let index = 0; index < left.length; index++)
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return difference === 0;
}

async function isValidMercadoPagoSignature(request: Request, dataId: string) {
  const secret = process.env["MERCADOPAGO_WEBHOOK_SECRET"];
  const signature = request.headers.get("x-signature") ?? "";
  const requestId = request.headers.get("x-request-id") ?? "";
  if (!secret || !signature || !requestId || !dataId) return false;
  const fields = new Map(
    signature.split(",").map((part) => part.trim().split("=", 2) as [string, string]),
  );
  const timestamp = fields.get("ts");
  const suppliedHash = fields.get("v1");
  if (!timestamp || !suppliedHash) return false;
  const manifest = `id:${dataId};request-id:${requestId};ts:${timestamp};`;
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = await crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(manifest));
  const expectedHash = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return safeEqualHex(expectedHash, suppliedHash);
}

export async function handleMercadoPagoWebhook(request: Request) {
  const mpToken = process.env["MERCADOPAGO_ACCESS_TOKEN"];
  const dataId = new URL(request.url).searchParams.get("data.id") ?? "";
  if (!mpToken || !(await isValidMercadoPagoSignature(request, dataId)))
    return new Response("Assinatura inválida", { status: 401 });
  const url = supabaseUrl();
  const key = serviceKey();
  if (!url || !key) return new Response("Servidor não configurado", { status: 503 });
  const { createClient } = await import("@supabase/supabase-js");
  const admin = createClient(url, key, {
    global: { fetch: createServiceFetch(key) },
    auth: { persistSession: false, autoRefreshToken: false },
  }) as unknown as SupabaseClient;
  const eventType = new URL(request.url).searchParams.get("type") ?? "";
  const body = (await request.json().catch(() => ({}))) as {
    type?: string;
    data?: { id?: string };
  };
  const type = eventType || body.type || "";
  if (type.includes("preapproval")) {
    const response = await fetch(
      `https://api.mercadopago.com/preapproval/${encodeURIComponent(dataId)}`,
      {
        headers: { Authorization: `Bearer ${mpToken}` },
      },
    );
    if (!response.ok)
      return new Response("Não foi possível consultar a assinatura", { status: 502 });
    const preapproval = (await response.json()) as {
      external_reference?: string;
      status?: string;
      id?: string;
      auto_recurring?: {
        next_payment_date?: string;
        transaction_amount?: number;
        currency_id?: string;
      };
    };
    const externalReference = preapproval.external_reference ?? "";
    if (!externalReference) return new Response("Referência ausente", { status: 400 });
    const { data: linkedSubscription } = await admin
      .from("subscriptions")
      .select("store_id,plan_key,status,current_period_ends_at")
      .eq("mercadopago_external_reference", externalReference)
      .maybeSingle();
    const storeId = linkedSubscription?.store_id;
    if (!storeId) return new Response("Assinatura não vinculada", { status: 404 });
    const expectedPlan = PAID_PLANS[linkedSubscription.plan_key as keyof typeof PAID_PLANS];
    if (
      !expectedPlan ||
      preapproval.auto_recurring?.currency_id !== "BRL" ||
      Math.round(Number(preapproval.auto_recurring.transaction_amount) * 100) !==
        Math.round(expectedPlan.monthlyPrice * 100)
    )
      return new Response("Valor ou moeda não corresponde ao plano", { status: 400 });
    const currentPeriodEndsAt = linkedSubscription.current_period_ends_at;
    const stillPaidThroughPeriodEnd = Boolean(
      linkedSubscription.status === "active" &&
      currentPeriodEndsAt &&
      Date.parse(currentPeriodEndsAt) > Date.now(),
    );
    const status =
      preapproval.status === "authorized"
        ? "active"
        : preapproval.status === "cancelled"
          ? stillPaidThroughPeriodEnd
            ? "active"
            : "cancelled"
          : preapproval.status === "paused"
            ? "past_due"
            : linkedSubscription.status;
    const { error } = await admin
      .from("subscriptions")
      .update({
        status,
        payment_provider: "mercadopago",
        payment_method: "card",
        mercadopago_preapproval_id: preapproval.id ?? dataId,
        mercadopago_external_reference: externalReference,
        current_period_ends_at:
          preapproval.auto_recurring?.next_payment_date ??
          (preapproval.status === "cancelled"
            ? currentPeriodEndsAt
            : preapproval.status === "authorized"
              ? addOneMonth().toISOString()
              : null),
        cancel_at_period_end: preapproval.status === "cancelled" && stillPaidThroughPeriodEnd,
        updated_at: new Date().toISOString(),
      })
      .eq("store_id", storeId);
    return new Response(error ? "Falha ao atualizar assinatura" : "OK", {
      status: error ? 500 : 200,
    });
  }

  if (type !== "payment" || !dataId) return new Response("Evento ignorado", { status: 200 });
  const response = await fetch(
    `https://api.mercadopago.com/v1/payments/${encodeURIComponent(dataId)}`,
    {
      headers: { Authorization: `Bearer ${mpToken}` },
    },
  );
  if (!response.ok) return new Response("Não foi possível consultar pagamento", { status: 502 });
  const payment = (await response.json()) as {
    id?: number;
    status?: string;
    external_reference?: string;
    transaction_amount?: number;
    date_approved?: string;
    payment_method_id?: string;
    currency_id?: string;
  };
  const externalReference = payment.external_reference ?? "";
  if (!externalReference || !payment.id || !payment.transaction_amount)
    return new Response("Pagamento sem referência", { status: 400 });
  const { data: linkedPayment } = await admin
    .from("platform_payments")
    .select("store_id,plan_key")
    .eq("external_reference", externalReference)
    .maybeSingle();
  const { data: linkedSubscription } = linkedPayment?.store_id
    ? { data: null }
    : await admin
        .from("subscriptions")
        .select("store_id,plan_key")
        .eq("mercadopago_external_reference", externalReference)
        .maybeSingle();
  const storeId = linkedPayment?.store_id ?? linkedSubscription?.store_id;
  if (!storeId) return new Response("Pagamento não vinculado", { status: 404 });
  const planKey = linkedPayment?.plan_key ?? linkedSubscription?.plan_key ?? "base";
  const expectedAmount = PAID_PLANS[planKey as keyof typeof PAID_PLANS]?.monthlyPrice;
  if (
    expectedAmount === undefined ||
    payment.currency_id !== "BRL" ||
    Math.round(payment.transaction_amount * 100) !== Math.round(expectedAmount * 100)
  )
    return new Response("Valor ou moeda não corresponde ao plano", { status: 400 });
  const paymentStatus =
    payment.status === "approved"
      ? "approved"
      : payment.status === "refunded"
        ? "refunded"
        : payment.status === "charged_back"
          ? "charged_back"
          : payment.status === "rejected" || payment.status === "cancelled"
            ? "rejected"
            : "pending";
  const { data: previouslySavedPayment } = await admin
    .from("platform_payments")
    .select("status")
    .eq("provider_payment_id", String(payment.id))
    .maybeSingle();
  const finalPaymentStatus =
    previouslySavedPayment?.status === "approved" &&
    paymentStatus !== "refunded" &&
    paymentStatus !== "charged_back"
      ? "approved"
      : paymentStatus;
  const { error: savePaymentError } = await admin.from("platform_payments").upsert(
    {
      store_id: storeId,
      provider: "mercadopago",
      provider_payment_id: String(payment.id),
      external_reference: externalReference,
      amount: payment.transaction_amount,
      plan_key: planKey,
      currency: "BRL",
      payment_method: payment.payment_method_id === "pix" ? "pix" : "card",
      status: finalPaymentStatus,
      paid_at:
        finalPaymentStatus === "approved"
          ? (payment.date_approved ?? new Date().toISOString())
          : null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "provider_payment_id" },
  );
  if (savePaymentError) return new Response("Falha ao gravar pagamento", { status: 500 });
  if (finalPaymentStatus === "approved") {
    const nextPeriod = addOneMonth();
    const { error } = await admin
      .from("subscriptions")
      .update({
        plan_key: planKey,
        status: "active",
        payment_provider: "mercadopago",
        payment_method: payment.payment_method_id === "pix" ? "pix" : "card",
        current_period_ends_at: nextPeriod.toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("store_id", storeId);
    if (error) return new Response("Falha ao ativar o plano", { status: 500 });
  } else if (finalPaymentStatus === "refunded" || finalPaymentStatus === "charged_back") {
    const { error } = await admin
      .from("subscriptions")
      .update({
        status: "past_due",
        cancel_at_period_end: false,
        updated_at: new Date().toISOString(),
      })
      .eq("store_id", storeId)
      .eq("status", "active")
      .eq("payment_method", "pix");
    if (error) return new Response("Falha ao atualizar o plano", { status: 500 });
  }
  return new Response("OK", { status: 200 });
}
