import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { appSupabase } from "@/lib/supabase-app";
import { BrandMark } from "@/components/brand-mark";

export const Route = createFileRoute("/q/$codigo")({ component: StaffCardLookupPage });

function StaffCardLookupPage() {
  const { codigo } = Route.useParams();
  const [customer, setCustomer] = useState<{
    id: string;
    name: string;
    balance: number;
    required: number;
    cycleId: string;
  } | null>(null);
  const [notice, setNotice] = useState("Conferindo o código com a loja…");
  useEffect(() => {
    let active = true;
    void (async () => {
      const {
        data: { user },
      } = await appSupabase.auth.getUser();
      if (!user) {
        if (active) setNotice("Mostre este código no balcão da loja.");
        return;
      }
      const { data, error } = await appSupabase
        .from("cards")
        .select(
          "id,customers!inner(full_name),card_cycles!inner(id,stamp_balance,stamps_required,completed_at,redeemed_at)",
        )
        .eq("qr_code", codigo)
        .eq("status", "active")
        .maybeSingle();
      if (!active) return;
      if (error || !data) {
        setNotice("Mostre este código no balcão da loja.");
        return;
      }
      const cycles = data.card_cycles as unknown as {
        id: string;
        stamp_balance: number;
        stamps_required: number;
        completed_at: string | null;
        redeemed_at: string | null;
      }[];
      const current = cycles.find((cycle) => !cycle.redeemed_at);
      const customerData = data.customers as unknown as { full_name: string };
      if (!current) {
        setNotice("Não encontramos um ciclo ativo. Confira o cadastro no painel.");
        return;
      }
      setCustomer({
        id: data.id,
        name: customerData.full_name,
        balance: current.stamp_balance,
        required: current.stamps_required,
        cycleId: current.id,
      });
      setNotice("");
    })();
    return () => {
      active = false;
    };
  }, [codigo]);
  return (
    <main className="grid min-h-screen place-items-center bg-[#f7f8fc] px-4 text-[#111a38]">
      <section className="w-full max-w-md rounded-3xl bg-white p-7 shadow-sm">
        <Link to="/" className="font-extrabold text-[#14255c]">
          <BrandMark />
        </Link>
        {customer ? (
          <>
            <h1 className="mt-6 text-2xl font-bold text-[#14255c]">{customer.name}</h1>
            <p className="mt-2">
              {customer.balance} de {customer.required} carimbos
            </p>
            <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
              Use o painel da loja para carimbar e entregar o prêmio. Este QR só identifica o cartão
              para a equipe.
            </p>
          </>
        ) : (
          <p role="status" className="mt-6 text-slate-700">
            {notice}
          </p>
        )}
      </section>
    </main>
  );
}
