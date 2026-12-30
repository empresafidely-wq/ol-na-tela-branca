import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { appSupabase } from "@/lib/supabase-app";
import { PanelFrame, PanelState } from "@/components/panel-nav";
import { useStoreAccess } from "@/hooks/use-store-access";
import { getOptionalFeatureStatus, inviteStaff } from "@/lib/optional-config.server";

export const Route = createFileRoute("/equipe")({ component: TeamPage });
type Member = {
  id: string;
  invited_email: string | null;
  role: "owner" | "staff";
  status: string;
  last_seen_at: string | null;
  created_at: string;
};

function TeamPage() {
  const { store, role, loading, error } = useStoreAccess();
  const sendInvite = useServerFn(inviteStaff);
  const [members, setMembers] = useState<Member[]>([]);
  const [canInvite, setCanInvite] = useState(false);
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!store) return;
    const [result, status] = await Promise.all([
      appSupabase
        .from("store_members")
        .select("id,invited_email,role,status,last_seen_at,created_at")
        .eq("store_id", store.id)
        .order("created_at"),
      getOptionalFeatureStatus(),
    ]);
    if (result.error) setNotice("Não foi possível carregar a equipe.");
    else setMembers((result.data ?? []) as Member[]);
    setCanInvite(status.teamInviteEnabled);
  }, [store]);
  useEffect(() => {
    void load();
  }, [load]);

  async function invite(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!store || !canInvite) return;
    setBusy(true);
    setNotice("");
    const {
      data: { session },
    } = await appSupabase.auth.getSession();
    if (!session?.access_token) {
      setBusy(false);
      setNotice("Sua sessão expirou. Entre novamente para convidar.");
      return;
    }
    const result = await sendInvite({
      data: { storeId: store.id, email, accessToken: session.access_token },
    });
    setBusy(false);
    if (!result.enabled)
      setNotice(
        "Convites estão desativados. Falta configurar a chave segura do Supabase no servidor.",
      );
    else if (!result.success) setNotice(result.message);
    else {
      setNotice(
        "Convite solicitado. A pessoa recebe um e-mail e o acesso libera depois que aceitar.",
      );
      setEmail("");
      await load();
    }
  }

  async function remove(member: Member) {
    if (!window.confirm(`Remover ${member.invited_email ?? "este atendente"} da equipe?`)) return;
    setBusy(true);
    const { error: removeError } = await appSupabase
      .from("store_members")
      .delete()
      .eq("id", member.id)
      .eq("store_id", store!.id)
      .neq("role", "owner");
    setBusy(false);
    setNotice(removeError ? removeError.message : "Acesso removido.");
    if (!removeError) await load();
  }

  return (
    <PanelFrame
      title="Equipe"
      storeName={store?.name}
      blocked={Boolean(store && !store.entitled)}
      accessStatus={store?.subscription_status}
    >
      <PanelState loading={loading} error={error}>
        {!store ? (
          <p className="mt-6 rounded-xl bg-white p-5">Nenhuma loja disponível.</p>
        ) : (
          <>
            {role !== "owner" && (
              <p className="mt-5 rounded-xl bg-amber-50 p-4 text-amber-950">
                Somente o dono pode convidar ou remover atendentes.
              </p>
            )}
            {role === "owner" && (
              <form
                onSubmit={invite}
                className="mt-5 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row"
              >
                <label className="flex-1 text-sm font-semibold text-[#14255c]">
                  E-mail do atendente
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4"
                  />
                </label>
                <button
                  disabled={busy || !canInvite}
                  className="mt-auto min-h-12 rounded-xl bg-[#14255c] px-5 font-bold text-white disabled:opacity-50"
                >
                  {busy ? "Enviando…" : "Convidar"}
                </button>
              </form>
            )}
            {!canInvite && (
              <p
                role="status"
                className="mt-3 rounded-xl bg-amber-50 p-4 text-sm leading-6 text-amber-950"
              >
                Convites por e-mail estão desativados. Configure `CARIMBOU_SUPABASE_SECRET_KEY`
                somente como segredo do servidor e o envio de e-mail do Supabase. Não use uma
                variável `VITE_`.
              </p>
            )}
            {notice && (
              <p role="status" className="mt-4 rounded-xl bg-[#eef1fb] p-3 text-sm text-[#14255c]">
                {notice}
              </p>
            )}
            <ul className="mt-5 space-y-3">
              {members.map((member) => (
                <li
                  key={member.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4"
                >
                  <div>
                    <p className="font-bold text-[#14255c]">
                      {member.invited_email ??
                        (member.role === "owner" ? "Dono da loja" : "Atendente")}
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      {member.role === "owner" ? "Dono" : "Atendente"} ·{" "}
                      {member.status === "active" ? "Ativo" : "Convite pendente"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {member.last_seen_at
                        ? `Último acesso: ${new Date(member.last_seen_at).toLocaleString("pt-BR")}`
                        : "Ainda sem acesso registrado"}
                    </p>
                  </div>
                  {role === "owner" && member.role === "staff" && (
                    <button
                      disabled={busy}
                      onClick={() => void remove(member)}
                      className="min-h-10 rounded-lg border border-red-200 px-3 text-sm font-semibold text-red-700"
                    >
                      Remover acesso
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </PanelState>
    </PanelFrame>
  );
}
