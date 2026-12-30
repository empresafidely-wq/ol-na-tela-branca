import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Gift } from "lucide-react";
import { appSupabase } from "@/lib/supabase-app";
import { PanelFrame, PanelState } from "@/components/panel-nav";
import { useStoreAccess } from "@/hooks/use-store-access";
import { getOptionalFeatureStatus } from "@/lib/optional-config.server";

export const Route = createFileRoute("/configuracoes")({ component: SettingsPage });

const segmentIcons: Record<string, string> = {
  cilios: "👁️",
  unhas: "💅",
  salao: "💇",
  estetica: "🌷",
  barbearia: "💈",
  cafe: "☕",
  padaria: "🧁",
  restaurante: "🍔",
  acai: "🍦",
  roupas: "👕",
  costura: "🧵",
  pet: "🐾",
  "lava-rapido": "🚙",
  academia: "🏋️",
  outro: "✨",
};

const cardColors = [
  { value: "#0f7a4a", label: "Verde" },
  { value: "#14255c", label: "Azul-marinho" },
  { value: "#a82e58", label: "Rosa" },
  { value: "#7c3aed", label: "Roxo" },
  { value: "#c2410c", label: "Laranja" },
  { value: "#374151", label: "Grafite" },
  { value: "#0f766e", label: "Turquesa" },
  { value: "#b45309", label: "Dourado" },
];

function describeLogoUploadError(message: string) {
  const normalized = message.toLowerCase();
  if (
    normalized.includes("bucket") &&
    (normalized.includes("not found") || normalized.includes("does not exist"))
  ) {
    return "O armazenamento de logos ainda não existe neste Supabase. A configuração da migration de logos precisa ser aplicada ao projeto.";
  }
  if (
    normalized.includes("row-level security") ||
    normalized.includes("permission denied") ||
    normalized.includes("unauthorized")
  ) {
    return "O Supabase recusou o envio por falta de permissão. Confira se a migration de logos foi aplicada e se esta conta é dona da loja.";
  }
  if (
    normalized.includes("mime") ||
    normalized.includes("content type") ||
    normalized.includes("size limit")
  ) {
    return "O Supabase recusou o arquivo. Escolha PNG, JPG ou WebP com até 2 MB.";
  }
  return `Não foi possível enviar a logo: ${message}`;
}

function SettingsPage() {
  const { store, role, loading, error, reload } = useStoreAccess();
  const [name, setName] = useState("");
  const [brandColor, setBrandColor] = useState("#0f7a4a");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [interval, setInterval] = useState("240");
  const [perDay, setPerDay] = useState("1");
  const [inactive, setInactive] = useState("30");
  const [stampCount, setStampCount] = useState("10");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [feature, setFeature] = useState({
    publicSupabaseConfigured: false,
    teamInviteEnabled: false,
    mercadoPagoConfigured: false,
  });
  const previewStampCount = Math.min(
    30,
    Math.max(5, Number(stampCount) || store?.stamps_required || 10),
  );

  useEffect(() => {
    if (!store) return;
    setName(store.name);
    setBrandColor(store.brand_color);
    setLogoFile(null);
    setRemoveLogo(false);
    setInterval(String(store.stamp_interval_minutes));
    setPerDay(String(store.max_stamps_per_day));
    setInactive(String(store.inactive_days));
    setStampCount(String(store.stamps_required));
    void getOptionalFeatureStatus().then(setFeature);
  }, [store]);

  useEffect(() => {
    if (!logoFile) {
      setLogoPreview(null);
      return;
    }
    const objectUrl = URL.createObjectURL(logoFile);
    setLogoPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [logoFile]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!store || role !== "owner") return;
    setBusy(true);
    setNotice("");
    let logoUrl = removeLogo ? null : store.logo_url;
    if (logoFile) {
      const extension =
        logoFile.type === "image/png" ? "png" : logoFile.type === "image/webp" ? "webp" : "jpg";
      const path = `${store.id}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await appSupabase.storage
        .from("store-logos")
        .upload(path, logoFile, { contentType: logoFile.type, cacheControl: "31536000" });
      if (uploadError) {
        setBusy(false);
        setNotice(describeLogoUploadError(uploadError.message));
        return;
      }
      logoUrl = appSupabase.storage.from("store-logos").getPublicUrl(path).data.publicUrl;
    }
    const { data: updatedStore, error: updateError } = await appSupabase
      .from("stores")
      .update({
        name: name.trim(),
        logo_url: logoUrl,
        stamp_interval_minutes: Number(interval),
        max_stamps_per_day: Number(perDay),
        inactive_days: Number(inactive),
      })
      .eq("id", store.id)
      .select("id")
      .maybeSingle();
    if (updateError) {
      setBusy(false);
      setNotice(updateError.message);
      return;
    }
    if (!updatedStore) {
      setBusy(false);
      setNotice("O Supabase não confirmou a gravação da loja. Entre novamente e tente salvar.");
      return;
    }
    if (Number(stampCount) !== store.stamps_required || brandColor !== store.brand_color) {
      const { error: programError } = await appSupabase.rpc("update_store_card", {
        p_store_id: store.id,
        p_reward_name: store.reward_name,
        p_stamps_required: Number(stampCount),
        p_brand_color: brandColor,
      });
      if (programError) {
        setBusy(false);
        setNotice(
          programError.message.includes("5, 8 ou 10") ||
            programError.message.includes("stamps_required")
            ? "Os outros dados foram salvos, mas o banco ainda precisa da atualização para aceitar metas de 5 a 30 carimbos."
            : `Os outros dados foram salvos, mas a quantidade de carimbos não mudou: ${programError.message}`,
        );
        await reload();
        return;
      }
    }
    setBusy(false);
    setNotice("Configurações salvas. A meta e o visual dos cartões foram atualizados.");
    await reload();
  }

  return (
    <PanelFrame
      title="Configurações"
      storeName={store?.name}
      blocked={Boolean(store && !store.entitled)}
      accessStatus={store?.subscription_status}
    >
      <PanelState loading={loading} error={error}>
        {!store ? (
          <p className="mt-6 rounded-xl bg-white p-5">Nenhuma loja disponível.</p>
        ) : (
          <>
            <section className="mt-5 max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div>
                <h2 className="text-xl font-bold text-[#14255c]">Prévia do cartão do cliente</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Confira como a identidade da sua loja e o prêmio aparecem no cartão digital. A
                  imagem e o nome acompanham o que você editar abaixo.
                </p>
              </div>
              <div className="mx-auto mt-5 max-w-lg [perspective:1100px]">
                <div
                  className="relative overflow-hidden rounded-[1.8rem] border border-white/25 p-5 text-white shadow-[0_26px_44px_-20px_rgba(14,26,56,0.55),inset_0_1px_0_rgba(255,255,255,0.32)] [transform:perspective(1100px)_rotateX(2deg)] sm:p-6"
                  style={{ backgroundColor: brandColor }}
                >
                  <div className="pointer-events-none absolute -right-9 -top-12 size-40 rounded-full border border-white/10 bg-white/[0.04]" />
                  <div className="relative flex items-center gap-3">
                    {logoPreview ? (
                      <img
                        src={logoPreview}
                        alt={`Prévia da logo de ${name || store.name}`}
                        className="size-14 shrink-0 rounded-2xl border border-white/25 bg-white object-cover shadow-lg"
                      />
                    ) : store.logo_url && !removeLogo ? (
                      <img
                        src={store.logo_url}
                        alt={`Logo de ${name || store.name}`}
                        className="size-14 shrink-0 rounded-2xl border border-white/25 bg-white object-cover shadow-lg"
                      />
                    ) : (
                      <span className="grid size-14 shrink-0 place-items-center rounded-2xl border border-white/20 bg-white/15 text-2xl shadow-lg">
                        {segmentIcons[store.business_type] ?? "✨"}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xl font-extrabold">{name.trim() || store.name}</p>
                      <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-white/70">
                        Cartão fidelidade
                      </p>
                    </div>
                    <span
                      className="grid size-11 shrink-0 place-items-center rounded-full border border-white/25 bg-white/10 text-xl"
                      title="Segmento da loja"
                      aria-label={`Segmento: ${store.business_type}`}
                    >
                      {segmentIcons[store.business_type] ?? "✨"}
                    </span>
                  </div>
                  <div className="relative mt-5 rounded-2xl bg-black/15 px-3 py-4 sm:px-4">
                    <div className="grid grid-cols-5 gap-2 sm:gap-3">
                      {Array.from({ length: previewStampCount }, (_, index) => (
                        <span
                          key={index}
                          className="grid aspect-square max-h-12 place-items-center rounded-full bg-white/[0.08] text-white/40 shadow-[0_6px_11px_-6px_rgba(0,0,0,0.5)]"
                        >
                          {index === previewStampCount - 1 ? (
                            <Gift aria-hidden="true" className="size-7" />
                          ) : (
                            <span
                              aria-hidden="true"
                              className="text-2xl leading-none drop-shadow-[0_3px_3px_rgba(0,0,0,0.35)]"
                            >
                              {segmentIcons[store.business_type] ?? "✨"}
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                    <p className="mt-3 text-right text-xs font-medium text-white/75">
                      0 de {stampCount} carimbos
                    </p>
                  </div>
                  <div className="relative mt-4 border-t border-white/15 pt-4">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/65">
                      Prêmio ao completar
                    </p>
                    <p className="mt-1 text-lg font-extrabold">{store.reward_name}</p>
                  </div>
                </div>
                <p className="mt-2 text-center text-xs text-slate-500">
                  Exemplo sem carimbos · o cartão de cada cliente mostra o progresso dele
                </p>
              </div>
            </section>
            {role === "owner" ? (
              <form
                onSubmit={save}
                className="mt-5 max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
              >
                <label className="block text-sm font-semibold text-[#14255c]">
                  Nome da loja
                  <input
                    required
                    minLength={2}
                    maxLength={80}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4"
                  />
                </label>
                <fieldset className="rounded-2xl border border-slate-200 p-4">
                  <legend className="px-1 text-sm font-bold text-[#14255c]">Cor do cartão</legend>
                  <div className="flex flex-wrap gap-3" aria-label="Escolha a cor do cartão">
                    {cardColors.map((color) => (
                      <button
                        key={color.value}
                        type="button"
                        aria-label={color.label}
                        aria-pressed={brandColor.toLowerCase() === color.value.toLowerCase()}
                        onClick={() => setBrandColor(color.value)}
                        className={`size-10 rounded-full border-2 shadow-sm transition ${brandColor.toLowerCase() === color.value.toLowerCase() ? "scale-110 border-[#14255c] ring-2 ring-[#14255c]/20" : "border-white hover:scale-105"}`}
                        style={{ backgroundColor: color.value }}
                      />
                    ))}
                    <label className="flex min-h-10 items-center gap-2 rounded-xl border border-slate-300 px-3 text-xs font-semibold text-slate-600">
                      Cor personalizada
                      <input
                        type="color"
                        aria-label="Escolher outra cor"
                        value={/^#[0-9a-f]{6}$/i.test(brandColor) ? brandColor : "#0f7a4a"}
                        onChange={(event) => setBrandColor(event.target.value)}
                        className="size-7 cursor-pointer border-0 bg-transparent p-0"
                      />
                    </label>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    A prévia acima mostra a cor aplicada ao cartão.
                  </p>
                </fieldset>
                <div className="rounded-2xl border border-slate-200 p-4">
                  <label
                    className="block text-sm font-semibold text-[#14255c]"
                    htmlFor="store-logo"
                  >
                    Logo do cartão digital
                  </label>
                  <p className="mt-1 text-sm font-normal text-slate-500">
                    PNG, JPG ou WebP de até 2 MB. A logo ficará visível no cartão público da sua
                    loja.
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-4">
                    {logoPreview ? (
                      <img
                        src={logoPreview}
                        alt="Prévia da nova logo"
                        className="size-16 rounded-2xl border border-slate-200 object-cover"
                      />
                    ) : store.logo_url && !removeLogo ? (
                      <img
                        src={store.logo_url}
                        alt={`Logo de ${store.name}`}
                        className="size-16 rounded-2xl border border-slate-200 object-cover"
                      />
                    ) : (
                      <span className="grid size-16 place-items-center rounded-2xl bg-[#14255c] text-xl font-extrabold text-white">
                        {name.trim().slice(0, 1).toUpperCase() || "L"}
                      </span>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <label
                        htmlFor="store-logo"
                        className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-slate-300 px-4 text-sm font-bold text-[#14255c]"
                      >
                        Escolher logo
                      </label>
                      {store.logo_url && !removeLogo && (
                        <button
                          type="button"
                          onClick={() => {
                            setLogoFile(null);
                            setRemoveLogo(true);
                          }}
                          className="min-h-11 rounded-xl px-3 text-sm font-semibold text-slate-600 underline"
                        >
                          Remover logo
                        </button>
                      )}
                      {logoFile && (
                        <button
                          type="button"
                          onClick={() => setLogoFile(null)}
                          className="min-h-11 rounded-xl px-3 text-sm font-semibold text-slate-600 underline"
                        >
                          Desfazer
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    id="store-logo"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0] ?? null;
                      if (
                        file &&
                        (file.size > 2 * 1024 * 1024 ||
                          !["image/png", "image/jpeg", "image/webp"].includes(file.type))
                      ) {
                        setNotice("Escolha PNG, JPG ou WebP com até 2 MB.");
                        event.target.value = "";
                        return;
                      }
                      setLogoFile(file);
                      setRemoveLogo(false);
                    }}
                  />
                </div>
                <label className="block text-sm font-semibold text-[#14255c]">
                  Carimbos para liberar o prêmio
                  <input
                    type="number"
                    min="5"
                    max="30"
                    step="1"
                    required
                    value={stampCount}
                    onChange={(event) => setStampCount(event.target.value)}
                    className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4"
                  />
                  <span className="mt-1 block text-xs font-normal leading-5 text-slate-500">
                    Escolha de 5 a 30 carimbos. A mudança atualiza os cartões em andamento e
                    considera os carimbos já registrados. Se a nova meta ficar abaixo do saldo
                    atual, o cartão conclui e o prêmio fica disponível.
                  </span>
                </label>
                <label className="block text-sm font-semibold text-[#14255c]">
                  Intervalo mínimo entre carimbos (horas)
                  <input
                    type="number"
                    min="0"
                    max="720"
                    step="1"
                    value={Number(interval) / 60}
                    onChange={(event) => setInterval(String(Number(event.target.value) * 60))}
                    className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4"
                  />
                  <span className="mt-1 block text-xs font-normal text-slate-500">
                    Hoje: {store.stamp_interval_minutes / 60} hora(s).
                  </span>
                </label>
                <label className="block text-sm font-semibold text-[#14255c]">
                  Máximo de carimbos por dia
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={perDay}
                    onChange={(event) => setPerDay(event.target.value)}
                    className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4"
                  />
                </label>
                <label className="block text-sm font-semibold text-[#14255c]">
                  Considerar cliente sumido após (dias)
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={inactive}
                    onChange={(event) => setInactive(event.target.value)}
                    className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4"
                  />
                </label>
                <button
                  disabled={busy}
                  className="min-h-12 rounded-xl bg-[#14255c] px-5 font-bold text-white disabled:opacity-50"
                >
                  {busy ? "Salvando…" : "Salvar configurações"}
                </button>
              </form>
            ) : (
              <p className="mt-5 rounded-xl bg-white p-5 text-slate-600">
                Apenas o dono pode alterar configurações da loja.
              </p>
            )}
            {notice && (
              <p
                role="status"
                className="mt-4 max-w-2xl rounded-xl bg-[#eef1fb] p-3 text-sm text-[#14255c]"
              >
                {notice}
              </p>
            )}
            <section className="mt-5 max-w-2xl rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-xl font-bold text-[#14255c]">Serviços conectados</h2>
              <ul className="mt-3 space-y-3 text-sm">
                <li className="flex justify-between gap-3">
                  <span>Configuração pública do Supabase</span>
                  <strong>{feature.publicSupabaseConfigured ? "Detectada" : "Pendente"}</strong>
                </li>
                <li className="flex justify-between gap-3">
                  <span>Recuperação de cartão e links pessoais</span>
                  <strong>{feature.teamInviteEnabled ? "Servidor configurado" : "Pendente"}</strong>
                </li>
                <li className="flex justify-between gap-3">
                  <span>Mercado Pago</span>
                  <strong>{feature.mercadoPagoConfigured ? "Configurado" : "Desativado"}</strong>
                </li>
              </ul>
              <p className="mt-4 text-xs leading-5 text-slate-500">
                Chaves privadas só podem ficar em segredos do servidor. Nunca use variáveis `VITE_`
                para elas.
              </p>
            </section>
          </>
        )}
      </PanelState>
    </PanelFrame>
  );
}
