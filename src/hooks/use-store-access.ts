import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { appSupabase } from "@/lib/supabase-app";
import { hasStoreEntitlement } from "@/lib/subscription-access";

export type StoreAccess = {
  id: string;
  name: string;
  slug: string;
  brand_color: string;
  logo_url: string | null;
  business_type: string;
  reward_name: string;
  stamps_required: number;
  stamp_interval_minutes: number;
  max_stamps_per_day: number;
  inactive_days: number;
  entitled: boolean;
  subscription_status: string | null;
  trial_ends_at: string | null;
  current_period_ends_at: string | null;
};

export function useStoreAccess({ allowExpired = false }: { allowExpired?: boolean } = {}) {
  const navigate = useNavigate();
  const [store, setStore] = useState<StoreAccess | null>(null);
  const [role, setRole] = useState<"owner" | "staff" | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const {
      data: { user },
    } = await appSupabase.auth.getUser();
    if (!user) {
      await navigate({ href: "/entrar" });
      return;
    }
    const { data: stores, error: storesError } = await appSupabase
      .from("stores")
      .select(
        "id,name,slug,brand_color,logo_url,business_type,stamp_interval_minutes,max_stamps_per_day,inactive_days",
      )
      .limit(20);
    if (storesError) {
      setError(
        "Não foi possível carregar a loja. Confira se as migrations estão aplicadas no Supabase.",
      );
      setStore(null);
      setLoading(false);
      return;
    }
    const selectedId = window.localStorage.getItem("carimbou.selected-store");
    const selected = (stores ?? []).find((item) => item.id === selectedId) ?? stores?.[0] ?? null;
    if (!selected) {
      setStore(null);
      setRole(null);
      setLoading(false);
      return;
    }
    window.localStorage.setItem("carimbou.selected-store", selected.id);
    const { data: member } = await appSupabase
      .from("store_members")
      .select("role")
      .eq("store_id", selected.id)
      .eq("user_id", user.id)
      .eq("status", "active")
      .maybeSingle();
    let entitled = false;
    let subscriptionStatus: string | null = null;
    let trialEndsAt: string | null = null;
    let currentPeriodEndsAt: string | null = null;
    if (!allowExpired) {
      const { data: subscription, error: subscriptionError } = await appSupabase
        .from("subscriptions")
        .select("status,trial_ends_at,current_period_ends_at")
        .eq("store_id", selected.id)
        .maybeSingle();
      if (!subscriptionError && subscription) {
        subscriptionStatus = subscription.status;
        trialEndsAt = subscription.trial_ends_at;
        currentPeriodEndsAt = subscription.current_period_ends_at;
        entitled = hasStoreEntitlement({
          status: subscription.status,
          trialEndsAt: subscription.trial_ends_at,
          currentPeriodEndsAt: subscription.current_period_ends_at,
        });
      }
    }
    const { data: program } = await appSupabase
      .from("programs")
      .select("reward_name,stamps_required")
      .eq("store_id", selected.id)
      .eq("active", true)
      .maybeSingle();
    setStore({
      ...(selected as Omit<StoreAccess, "reward_name" | "stamps_required">),
      entitled,
      subscription_status: subscriptionStatus,
      trial_ends_at: trialEndsAt,
      current_period_ends_at: currentPeriodEndsAt,
      reward_name: program?.reward_name ?? "Prêmio especial",
      stamps_required: program?.stamps_required ?? 10,
    });
    setRole(member?.role === "owner" ? "owner" : "staff");
    setLoading(false);
  }, [allowExpired, navigate]);

  useEffect(() => {
    void load();
  }, [load]);

  const selectedStoreId = store?.id;
  const refreshEntitlement = useCallback(async () => {
    if (allowExpired || !selectedStoreId) return;
    const { data: subscription, error: subscriptionError } = await appSupabase
      .from("subscriptions")
      .select("status,trial_ends_at,current_period_ends_at")
      .eq("store_id", selectedStoreId)
      .maybeSingle();
    if (subscriptionError || !subscription) return;
    setStore((current) =>
      current?.id === selectedStoreId
        ? {
            ...current,
            entitled: hasStoreEntitlement({
              status: subscription.status,
              trialEndsAt: subscription.trial_ends_at,
              currentPeriodEndsAt: subscription.current_period_ends_at,
            }),
            subscription_status: subscription.status,
            trial_ends_at: subscription.trial_ends_at,
            current_period_ends_at: subscription.current_period_ends_at,
          }
        : current,
    );
  }, [allowExpired, selectedStoreId]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") void refreshEntitlement();
    };
    const interval = window.setInterval(refresh, 20_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [refreshEntitlement]);

  return { store, role, loading, error, reload: load };
}
