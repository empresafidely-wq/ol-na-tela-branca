import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { appSupabase } from "@/lib/supabase-app";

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
    if (!allowExpired) {
      const { data: subscription, error: subscriptionError } = await appSupabase
        .from("subscriptions")
        .select("status,trial_ends_at,current_period_ends_at")
        .eq("store_id", selected.id)
        .maybeSingle();
      if (!subscriptionError && subscription) {
        const entitled =
          (subscription.status === "trial" &&
            Boolean(subscription.trial_ends_at) &&
            Date.parse(subscription.trial_ends_at!) > Date.now()) ||
          (subscription.status === "active" &&
            (!subscription.current_period_ends_at ||
              Date.parse(subscription.current_period_ends_at) > Date.now()));
        if (!entitled) {
          setLoading(false);
          await navigate({ href: "/planos" });
          return;
        }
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
      reward_name: program?.reward_name ?? "Prêmio especial",
      stamps_required: program?.stamps_required ?? 10,
    });
    setRole(member?.role === "owner" ? "owner" : "staff");
    setLoading(false);
  }, [allowExpired, navigate]);

  useEffect(() => {
    void load();
  }, [load]);
  return { store, role, loading, error, reload: load };
}
