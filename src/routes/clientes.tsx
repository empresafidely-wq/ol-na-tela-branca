import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { appSupabase } from "@/lib/supabase-app";
import { PanelFrame, PanelState } from "@/components/panel-nav";
import { useStoreAccess } from "@/hooks/use-store-access";

export const Route = createFileRoute("/clientes")({ component: CustomersPage });
type CustomerRow = {
  id: string;
  full_name: string;
  phone_e164: string;
  created_at: string;
  last_access_at: string | null;
  cards: {
    id: string;
    qr_code: string;
    card_cycles: {
      id: string;
      stamp_balance: number;
      stamps_required: number;
      completed_at: string | null;
      redeemed_at: string | null;
      started_at: string;
    }[];
  }[];
};
type CustomerFilter = "all" | "dormant" | "one-left" | "reward";

function CustomersPage() {
  const { store, role, loading, error } = useStoreAccess();
  const [rows, setRows] = useState<CustomerRow[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<CustomerFilter>("all");
  const [notice, setNotice] = useState("");
  const [editId, setEditId] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const load = useCallback(async () => {
    if (!store) return;
    const { data, error: queryError } = await appSupabase
      .from("customers")
      .select(
        "id,full_name,phone_e164,last_access_at,created_at,cards!inner(id,qr_code,card_cycles(id,stamp_balance,stamps_required,completed_at,redeemed_at,started_at))",
      )
      .eq("store_id", store.id)
      .order("created_at", { ascending: false })
      .limit(500);
    if (queryError)
      setNotice("Não foi possível carregar os clientes. Confira se as migrations estão aplicadas.");
    else setRows((data ?? []) as unknown as CustomerRow[]);
  }, [store]);
  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(
    () =>
      rows.filter((customer) => {
        const matchesSearch = `${customer.full_name} ${customer.phone_e164}`
          .toLowerCase()
          .includes(search.toLowerCase());
        const cycle = customer.cards[0]?.card_cycles.find((item) => !item.redeemed_at);
        const lastActivity = customer.last_access_at ?? customer.created_at;
        const dormant =
          Date.now() - new Date(lastActivity).getTime() > store!.inactive_days * 86400000;
        const matchesFilter =
          filter === "all" ||
          (filter === "dormant" && dormant) ||
          (filter === "one-left" && cycle?.stamp_balance === (cycle?.stamps_required ?? 0) - 1) ||
          (filter === "reward" && Boolean(cycle?.completed_at));
        return matchesSearch && matchesFilter;
      }),
    [rows, search, filter, store],
  );

  async function savePhone(customerId: string) {
    setBusy(true);
    const digits = newPhone.replace(/\D/g, "");
    const normalized = newPhone.trim().startsWith("+")
      ? `+${digits}`
      : `+${digits.startsWith("55") ? digits : `55${digits}`}`;
    const { error: updateError } = await appSupabase.rpc("owner_change_customer_phone", {
      p_customer_id: customerId,
      p_phone_e164: normalized,
    });
    setBusy(false);
    setNotice(
      updateError
        ? updateError.message
        : "Telefone atualizado; acessos e links antigos foram encerrados.",
    );
    if (!updateError) {
      setEditId("");
      setNewPhone("");
      await load();
    }
  }

  async function createPersonalLink(customer: CustomerRow) {
    setBusy(true);
    const { data: token, error: linkError } = await appSupabase.rpc("staff_create_personal_link", {
      p_customer_id: customer.id,
    });
    setBusy(false);
    if (linkError || !token) {
      setNotice(linkError?.message ?? "Não foi possível criar o link.");
      return;
    }
    const url = `${window.location.origin}/acesso/${token}`;
    const whatsapp = `https://wa.me/${customer.phone_e164.replace(/\D/g, "")}?text=${encodeURIComponent(`Olá, ${customer.full_name.split(" ")[0]}! Aqui está seu novo link do cartão fidelidade: ${url}`)}`;
    window.open(whatsapp, "_blank", "noopener,noreferrer");
    setNotice("O WhatsApp abriu com um link novo. Você ainda precisa tocar em enviar.");
  }

  async function anonymize(customer: CustomerRow) {
    if (
      !window.confirm(
        `Remover nome e telefone de ${customer.full_name}? O histórico de carimbos continuará sem esses dados.`,
      )
    )
      return;
    setBusy(true);
    const { error: deleteError } = await appSupabase.rpc("owner_anonymize_customer", {
      p_customer_id: customer.id,
    });
    setBusy(false);
    setNotice(
      deleteError
        ? deleteError.message
        : "Dados pessoais removidos; histórico do programa preservado.",
    );
    if (!deleteError) await load();
  }

  const allVisibleSelected =
    visible.length > 0 && visible.every((customer) => selectedIds.includes(customer.id));

  function toggleVisibleSelection() {
    setSelectedIds((current) =>
      allVisibleSelected
        ? current.filter((id) => !visible.some((customer) => customer.id === id))
        : [...new Set([...current, ...visible.map((customer) => customer.id)])],
    );
  }

  async function deleteSelectedCustomers() {
    if (!store || role !== "owner" || selectedIds.length === 0) return;
    const selectedCustomers = rows.filter((customer) => selectedIds.includes(customer.id));
    const names = selectedCustomers
      .slice(0, 5)
      .map((customer) => customer.full_name)
      .join(", ");
    const extraCount = selectedCustomers.length - Math.min(selectedCustomers.length, 5);
    const description = extraCount > 0 ? `${names} e mais ${extraCount}` : names;
    if (
      !window.confirm(
        `Excluir definitivamente ${selectedCustomers.length} cliente(s)${description ? `: ${description}` : ""}? Isso também apaga os cartões, carimbos, resgates e histórico de mensagens. Esta ação não pode ser desfeita.`,
      )
    )
      return;

    setBusy(true);
    setNotice("");
    const { data, error: deleteError } = await appSupabase.rpc("owner_delete_customers", {
      p_customer_ids: selectedIds,
    });
    setBusy(false);
    if (deleteError) {
      setNotice(`Não foi possível excluir os clientes: ${deleteError.message}`);
      return;
    }
    setSelectedIds([]);
    setNotice(`${data ?? selectedIds.length} cliente(s) excluído(s) permanentemente.`);
    await load();
  }

  return (
    <PanelFrame
      title="Clientes"
      storeName={store?.name}
      blocked={Boolean(store && !store.entitled)}
      accessStatus={store?.subscription_status}
    >
      <PanelState loading={loading} error={error}>
        {!store ? (
          <p className="mt-6 rounded-xl bg-white p-5">Nenhuma loja disponível.</p>
        ) : (
          <>
            <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto]">
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar por nome ou telefone"
                className="min-h-12 rounded-xl border border-slate-300 bg-white px-4"
              />
              <select
                value={filter}
                onChange={(event) => setFilter(event.target.value as CustomerFilter)}
                className="min-h-12 rounded-xl border border-slate-300 bg-white px-4"
              >
                <option value="all">Todos</option>
                <option value="dormant">Sumidos</option>
                <option value="one-left">Falta 1 carimbo</option>
                <option value="reward">Prêmio liberado</option>
              </select>
            </div>
            {notice && (
              <p role="status" className="mt-4 rounded-xl bg-[#eef1fb] p-3 text-sm text-[#14255c]">
                {notice}
              </p>
            )}
            {role === "owner" && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
                <label className="flex min-h-10 items-center gap-3 px-1 text-sm font-semibold text-[#14255c]">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleVisibleSelection}
                    aria-label="Selecionar todos os clientes exibidos"
                    className="h-5 w-5 accent-[#14255c]"
                  />
                  Selecionar todos os clientes exibidos ({visible.length})
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm text-slate-600">
                    {selectedIds.length} selecionado(s)
                  </span>
                  {selectedIds.length > 0 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setSelectedIds([])}
                      className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-[#14255c] disabled:opacity-50"
                    >
                      Limpar seleção
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy || selectedIds.length === 0}
                    onClick={() => void deleteSelectedCustomers()}
                    className="min-h-10 rounded-lg bg-red-700 px-4 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Excluir selecionados
                  </button>
                </div>
              </div>
            )}
            <ul className="mt-5 grid gap-3">
              {visible.map((customer) => {
                const cycle = customer.cards[0]?.card_cycles.find((item) => !item.redeemed_at);
                const full = cycle?.completed_at;
                return (
                  <li
                    key={customer.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        {role === "owner" && (
                          <label className="mb-2 flex items-center gap-2 text-sm text-slate-700">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(customer.id)}
                              onChange={() =>
                                setSelectedIds((current) =>
                                  current.includes(customer.id)
                                    ? current.filter((id) => id !== customer.id)
                                    : [...current, customer.id],
                                )
                              }
                              aria-label={`Selecionar ${customer.full_name} para exclusão`}
                              className="h-5 w-5 accent-[#14255c]"
                            />
                            Selecionar para exclusão
                          </label>
                        )}
                        <h2 className="text-lg font-bold text-[#14255c]">{customer.full_name}</h2>
                        <p className="text-sm text-slate-600">{customer.phone_e164}</p>
                        <p className="mt-2 text-sm">
                          {full
                            ? "Prêmio liberado"
                            : cycle
                              ? `${cycle.stamp_balance}/${cycle.stamps_required} carimbos`
                              : "Sem ciclo ativo"}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <a
                          href={`https://wa.me/${customer.phone_e164.replace(/\D/g, "")}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-10 items-center rounded-lg border border-slate-300 px-3 text-sm font-semibold text-[#14255c]"
                        >
                          Chamar no WhatsApp
                        </a>
                        {role === "owner" && (
                          <button
                            disabled={busy}
                            onClick={() => void createPersonalLink(customer)}
                            className="min-h-10 rounded-lg bg-[#14255c] px-3 text-sm font-semibold text-white"
                          >
                            Enviar novo link
                          </button>
                        )}
                      </div>
                    </div>
                    {role === "owner" && customer.full_name !== "Cliente removido" && (
                      <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                        <button
                          onClick={() => {
                            setEditId(editId === customer.id ? "" : customer.id);
                            setNewPhone(customer.phone_e164);
                          }}
                          className="min-h-10 rounded-lg px-3 text-sm font-semibold text-[#14255c] underline"
                        >
                          Trocar telefone
                        </button>
                        <button
                          disabled={busy}
                          onClick={() => void anonymize(customer)}
                          className="min-h-10 rounded-lg px-3 text-sm font-semibold text-red-700 underline"
                        >
                          Remover dados pessoais
                        </button>
                      </div>
                    )}
                    {editId === customer.id && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <input
                          value={newPhone}
                          onChange={(event) => setNewPhone(event.target.value)}
                          aria-label="Novo telefone"
                          className="min-h-11 rounded-lg border border-slate-300 px-3"
                        />
                        <button
                          disabled={busy}
                          onClick={() => void savePhone(customer.id)}
                          className="min-h-11 rounded-lg bg-[#14255c] px-4 font-bold text-white"
                        >
                          Salvar
                        </button>
                        <button
                          onClick={() => setEditId("")}
                          className="min-h-11 rounded-lg border border-slate-300 px-4"
                        >
                          Cancelar
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            {visible.length === 0 && (
              <p className="mt-5 rounded-2xl bg-white p-6 text-slate-600">
                Nenhum cliente encontrado para este filtro.
              </p>
            )}
          </>
        )}
      </PanelState>
    </PanelFrame>
  );
}
