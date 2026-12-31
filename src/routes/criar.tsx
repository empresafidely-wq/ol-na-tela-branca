import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Gift,
  ImagePlus,
  QrCode,
  Sparkles,
} from "lucide-react";
import { appSupabase, errorMessage } from "@/lib/supabase-app";
import { BrandMark } from "@/components/brand-mark";
import { normalizeCustomerPhone } from "@/lib/customer-phone";

export const Route = createFileRoute("/criar")({ component: CreateStorePage });

const draftKey = "carimbou.store-draft.v2";
type Draft = {
  name: string;
  business: string;
  color: string;
  reward: string;
  required: string;
  customerRange: string;
  step: number;
};
const emptyDraft: Draft = {
  name: "",
  business: "barbearia",
  color: "#117650",
  reward: "",
  required: "10",
  customerRange: "Até 50",
  step: 0,
};

const segments = [
  { id: "cilios", label: "Cílios e sobrancelha", icon: "👁️", color: "#8b4e36" },
  { id: "unhas", label: "Unhas", icon: "💅", color: "#b93464" },
  { id: "salao", label: "Salão de beleza", icon: "💇", color: "#9b477a" },
  { id: "estetica", label: "Estética", icon: "🌷", color: "#a64872" },
  { id: "barbearia", label: "Barbearia", icon: "💈", color: "#117650" },
  { id: "cafe", label: "Cafeteria", icon: "☕", color: "#89532f" },
  { id: "padaria", label: "Padaria e doces", icon: "🧁", color: "#aa633a" },
  { id: "restaurante", label: "Lanches e restaurante", icon: "🍔", color: "#9c572d" },
  { id: "acai", label: "Açaí e sorvete", icon: "🍦", color: "#713f88" },
  { id: "roupas", label: "Loja de roupas", icon: "👕", color: "#3d6688" },
  { id: "costura", label: "Costura e ajustes", icon: "🧵", color: "#6d557c" },
  { id: "pet", label: "Pet shop", icon: "🐾", color: "#b36d3c" },
  { id: "lava-rapido", label: "Lava-rápido", icon: "🚙", color: "#28739a" },
  { id: "academia", label: "Academia", icon: "🏋️", color: "#3a5f89" },
  { id: "outro", label: "Outro", icon: "✨", color: "#117650" },
];

const loadingItems = [
  "Validando o seu acesso",
  "Criando a sua loja",
  "Preparando cartão e prêmio",
  "Finalizando e abrindo o painel",
];

function readDraft(): Draft {
  if (typeof window === "undefined") return emptyDraft;
  try {
    const value = window.sessionStorage.getItem(draftKey);
    if (!value) return emptyDraft;
    const draft = JSON.parse(value) as Partial<Draft>;
    return { ...emptyDraft, ...draft, step: Math.max(0, Math.min(Number(draft.step) || 0, 4)) };
  } catch {
    return emptyDraft;
  }
}

function formatOwnerWhatsapp(value: string) {
  const trimmed = value.trim();
  if (trimmed.startsWith("+")) return `+${trimmed.slice(1).replace(/\D/g, "").slice(0, 15)}`;
  const digits = trimmed.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 2) return digits ? `(${digits})` : "";
  const ddd = digits.slice(0, 2);
  const local = digits.slice(2);
  if (local.length === 0) return `(${ddd})`;
  const firstGroupLength = digits.length === 11 ? 5 : 4;
  if (local.length <= firstGroupLength) return `(${ddd}) ${local}`;
  return `(${ddd}) ${local.slice(0, firstGroupLength)}-${local.slice(firstGroupLength, firstGroupLength + 4)}`;
}

function caretAfterPhoneDigits(value: string, digitCount: number) {
  if (digitCount === 0) return value.startsWith("+") ? 1 : 0;
  let seen = 0;
  for (let index = 0; index < value.length; index += 1) {
    if (/\d/.test(value[index] ?? "")) seen += 1;
    if (seen === digitCount) return index + 1;
  }
  return value.length;
}

function CreateStorePage() {
  const navigate = useNavigate();
  const ownerWhatsappInput = useRef<HTMLInputElement>(null);
  const [draft] = useState(readDraft);
  const [name, setName] = useState(draft.name);
  const [business, setBusiness] = useState(draft.business);
  const [color, setColor] = useState(draft.color);
  const [reward, setReward] = useState(draft.reward);
  const [required, setRequired] = useState(draft.required);
  const [customerRange, setCustomerRange] = useState(draft.customerRange);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [step, setStep] = useState(draft.step);
  const [email, setEmail] = useState("");
  const [ownerWhatsapp, setOwnerWhatsapp] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [existingStore, setExistingStore] = useState(false);
  const [accessCheckError, setAccessCheckError] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [loadingStage, setLoadingStage] = useState(0);
  const selectedSegment = segments.find((segment) => segment.id === business) ?? segments.at(-1)!;
  const journeyStage = step === 0 ? 0 : step < 4 ? 1 : 2;
  const journeyCopy = [
    "Só 3 passos para fidelizar os seus clientes",
    "Passo 2 de 3: preparando seu cartão",
    "Passo 3 de 3: criando seu acesso",
  ][journeyStage];

  useEffect(() => {
    void (async () => {
      const {
        data: { user },
      } = await appSupabase.auth.getUser();
      setSignedIn(Boolean(user));
      if (user) {
        const { data: store, error } = await appSupabase
          .from("stores")
          .select("id")
          .limit(1)
          .maybeSingle();
        setAccessCheckError(Boolean(error));
        setExistingStore(Boolean(store));
      }
      setCheckingAccess(false);
    })();
  }, []);

  useEffect(() => {
    if (!existingStore || checkingAccess) return;
    window.sessionStorage.removeItem(draftKey);
    void navigate({ href: "/painel", replace: true });
  }, [checkingAccess, existingStore, navigate]);

  useEffect(() => {
    if (!logoFile) {
      setLogoPreview(null);
      return;
    }
    const objectUrl = URL.createObjectURL(logoFile);
    setLogoPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [logoFile]);

  useEffect(() => {
    window.sessionStorage.setItem(
      draftKey,
      JSON.stringify({ name, business, color, reward, required, customerRange, step }),
    );
  }, [name, business, color, reward, required, customerRange, step]);

  function slugify(value: string) {
    return value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48);
  }

  async function activate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    let normalizedWhatsapp: string;
    try {
      normalizedWhatsapp = normalizeCustomerPhone(ownerWhatsapp);
    } catch {
      setMessage("Digite seu WhatsApp com DDD para podermos falar com você sobre sua conta.");
      return;
    }
    setBusy(true);
    setMessage("");
    setLoadingStage(0);
    await new Promise((resolve) => window.setTimeout(resolve, 450));
    const {
      data: { user: currentUser },
    } = await appSupabase.auth.getUser();
    if (!currentUser) {
      const normalizedEmail = email.trim().toLowerCase();
      let access = await appSupabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: { data: { whatsapp: normalizedWhatsapp } },
      });
      if (access.error && /already registered|already exists/i.test(access.error.message)) {
        access = await appSupabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
      }
      if (access.error) {
        setBusy(false);
        setMessage(errorMessage(access.error));
        return;
      }
      if (!access.data.session) {
        setBusy(false);
        setMessage(
          "O Supabase ainda está exigindo confirmação por e-mail. Confira a configuração de login e tente novamente.",
        );
        return;
      }
      setSignedIn(true);
    }
    // Sign-in can happen inside this flow, after the first page check ran.
    // Recheck before writing so an account with a store goes to its panel.
    const { data: visibleStore, error: storeLookupError } = await appSupabase
      .from("stores")
      .select("id")
      .limit(1)
      .maybeSingle();
    if (storeLookupError) {
      setBusy(false);
      setMessage(
        "Não consegui confirmar se esta conta já tem uma loja. Atualize a página ou entre no painel antes de tentar criar outra.",
      );
      return;
    }
    if (visibleStore) {
      window.sessionStorage.removeItem(draftKey);
      setBusy(false);
      await navigate({ href: "/painel", replace: true });
      return;
    }
    const { error: contactError } = await appSupabase.auth.updateUser({
      data: { whatsapp: normalizedWhatsapp },
    });
    if (contactError) {
      setBusy(false);
      setMessage("Não consegui salvar seu WhatsApp. Confira o número e tente novamente.");
      return;
    }
    setLoadingStage(1);
    const params = new URLSearchParams(window.location.search);
    const { data: storeId, error } = await appSupabase.rpc("create_store", {
      p_name: name.trim(),
      p_slug: slugify(name),
      p_business_type: business,
      p_reward_name: reward.trim(),
      p_stamps_required: Number(required),
      p_brand_color: color,
      p_utm_source: params.get("utm_source"),
      p_utm_medium: params.get("utm_medium"),
      p_utm_campaign: params.get("utm_campaign"),
      p_utm_content: params.get("utm_content"),
    });
    if (error) {
      if (error.message.includes("owner already has a store")) {
        window.sessionStorage.removeItem(draftKey);
        setBusy(false);
        await navigate({ href: "/painel", replace: true });
        return;
      }
      setBusy(false);
      setMessage(
        error.message.includes("duplicate key")
          ? "Esse endereço de loja já está em uso. Altere o nome e tente novamente."
          : errorMessage(error),
      );
      return;
    }
    setLoadingStage(2);
    if (logoFile && storeId) {
      const extension =
        logoFile.type === "image/png" ? "png" : logoFile.type === "image/webp" ? "webp" : "jpg";
      const path = `${storeId}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await appSupabase.storage
        .from("store-logos")
        .upload(path, logoFile, { contentType: logoFile.type, cacheControl: "31536000" });
      if (!uploadError) {
        const logoUrl = appSupabase.storage.from("store-logos").getPublicUrl(path).data.publicUrl;
        const { data: savedLogo, error: logoSaveError } = await appSupabase
          .from("stores")
          .update({ logo_url: logoUrl })
          .eq("id", storeId)
          .select("id")
          .maybeSingle();
        if (logoSaveError || !savedLogo) {
          setMessage(
            "A loja foi criada, mas não conseguimos salvar a logo. Você pode adicioná-la em Configurações.",
          );
        }
      } else {
        setMessage(
          "A loja foi criada, mas não conseguimos enviar a logo. Você pode adicioná-la em Configurações.",
        );
      }
    }
    await new Promise((resolve) => window.setTimeout(resolve, 550));
    setLoadingStage(3);
    await new Promise((resolve) => window.setTimeout(resolve, 650));
    setLoadingStage(4);
    await new Promise((resolve) => window.setTimeout(resolve, 300));
    window.sessionStorage.removeItem(draftKey);
    await navigate({ href: "/painel" });
  }

  if (checkingAccess) {
    return (
      <main className="grid min-h-screen place-items-center bg-gradient-to-br from-[#18a567] via-[#07834f] to-[#77b84f] px-4 text-white">
        <p role="status" className="rounded-2xl bg-white/10 px-5 py-4 font-semibold">
          Verificando se sua conta já tem uma loja…
        </p>
      </main>
    );
  }

  if (existingStore) {
    return (
      <main className="grid min-h-screen place-items-center bg-gradient-to-br from-[#18a567] via-[#07834f] to-[#77b84f] px-4 py-8 text-white">
        <section className="w-full max-w-xl rounded-[2rem] border border-white/20 bg-[#087047]/80 p-6 shadow-2xl sm:p-9">
          <BrandMark />
          <p className="mt-6 text-sm font-bold uppercase tracking-[0.12em] text-[#ffe078]">
            Conta já conectada
          </p>
          <h1 className="mt-2 text-3xl font-extrabold">Sua loja já está no Fidely.</h1>
          <p className="mt-3 leading-7 text-white/85">
            Esta conta já tem uma loja. Acesse o painel para continuar usando e escolher um plano
            maior quando precisar. Cada conta pode ter uma loja.
          </p>
          <Link
            to="/painel"
            className="mt-7 inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-white to-[#edfff4] px-5 font-extrabold text-[#087047] shadow-lg transition hover:brightness-95"
          >
            Entrar na minha loja
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </section>
      </main>
    );
  }

  if (accessCheckError) {
    return (
      <main className="grid min-h-screen place-items-center bg-gradient-to-br from-[#18a567] via-[#07834f] to-[#77b84f] px-4 py-8 text-white">
        <section className="w-full max-w-xl rounded-[2rem] border border-white/20 bg-[#087047]/80 p-6 shadow-2xl sm:p-9">
          <BrandMark />
          <h1 className="mt-6 text-2xl font-extrabold">Não consegui verificar sua loja.</h1>
          <p className="mt-3 leading-7 text-white/85">
            Para evitar criar uma loja duplicada, entre no painel ou atualize esta página antes de
            continuar.
          </p>
          <Link
            to="/painel"
            className="mt-7 inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-white to-[#edfff4] px-5 font-extrabold text-[#087047] shadow-lg transition hover:brightness-95"
          >
            Abrir meu painel
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-gradient-to-br from-[#18a567] via-[#07834f] to-[#77b84f] px-4 py-5 text-white sm:px-6 sm:py-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-36 size-72 rounded-full bg-[#a8e9a0] opacity-30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-8 size-80 rounded-full bg-[#0c563e] opacity-35 blur-3xl"
      />
      <div className="relative mx-auto max-w-5xl">
        <header className="flex items-center justify-between">
          <Link
            to="/"
            className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight text-white"
          >
            <BrandMark />
          </Link>
          <span className="hidden items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-medium text-white/90 shadow-sm sm:inline-flex">
            <Sparkles aria-hidden="true" className="size-3.5 text-[#ffe078]" />
            Um carinho a cada visita
          </span>
        </header>

        <section
          aria-label={`Passo ${journeyStage + 1} de 3`}
          className="relative mt-6 text-center sm:mt-8"
        >
          <p className="text-base font-extrabold leading-tight sm:text-lg">{journeyCopy}</p>
        </section>

        <div className="mx-auto mt-5 grid max-w-xl gap-4 sm:mt-7 sm:gap-5">
          <section aria-label="Exemplo do cartão fidelidade">
            <div className="relative isolate px-1 pb-4 pt-1 [perspective:1100px]">
              <div
                aria-hidden="true"
                className="absolute inset-x-7 bottom-1 h-7 rounded-[50%] bg-[#063b29]/60 blur-xl"
              />
              <div
                className="relative overflow-hidden rounded-[1.8rem] border border-white/30 p-4 text-white shadow-[0_28px_48px_-20px_rgba(0,40,26,0.8),inset_0_1px_0_rgba(255,255,255,0.35)] transition-transform duration-300 [transform:perspective(1100px)_rotateX(2deg)] hover:[transform:perspective(1100px)_rotateX(0deg)_translateY(-3px)] sm:rounded-[2rem] sm:p-5"
                style={{
                  background: `linear-gradient(135deg, ${color} 0%, #17633f 62%, #064b32 100%)`,
                }}
              >
                <div className="absolute -right-8 -top-10 size-36 rounded-full border border-white/10 bg-white/5" />
                <div className="absolute -bottom-16 right-16 size-40 rounded-full border border-white/10" />
                <div className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/[0.11] to-transparent" />
                <div className="relative flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-white/80 bg-gradient-to-br from-[#fffef4] to-[#f1e8c9] text-[#f4b900] shadow-[0_9px_16px_-6px_rgba(0,24,16,0.55),inset_0_2px_3px_rgba(255,255,255,0.9)]">
                      {logoPreview ? (
                        <img src={logoPreview} alt="" className="size-full object-cover" />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="text-[1.85rem] leading-none drop-shadow-[0_3px_3px_rgba(0,30,15,0.38)]"
                        >
                          {selectedSegment.icon}
                        </span>
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-bold">{name || "Ateliê Aurora"}</p>
                      <p className="mt-0.5 text-xs text-white/70">Cartão fidelidade</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-extrabold leading-none">2/{required}</p>
                    <p className="mt-1 text-[11px] text-white/70">carimbos</p>
                  </div>
                </div>
                <div className="relative mt-4 grid grid-cols-5 gap-2 rounded-xl bg-black/15 px-3 py-3 sm:gap-2.5 sm:px-4">
                  {Array.from({ length: Number(required) }, (_, index) => (
                    <span
                      key={index}
                      aria-hidden="true"
                      className={`grid aspect-square max-h-12 place-items-center rounded-full transition-transform ${index < 2 ? "-translate-y-1 bg-gradient-to-br from-[#ffe990]/30 to-[#f4b900]/10 text-[#ffd44f] drop-shadow-[0_8px_7px_rgba(0,24,16,0.55)]" : index === Number(required) - 1 ? "translate-y-0.5 bg-white/[0.08] text-white/35 drop-shadow-[0_6px_5px_rgba(0,24,16,0.45)]" : "bg-white/[0.06] text-white/30 drop-shadow-[0_6px_5px_rgba(0,24,16,0.42)]"}`}
                    >
                      {index === Number(required) - 1 ? (
                        <Gift className="size-7 drop-shadow-[0_3px_3px_rgba(0,24,16,0.55)]" />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="text-xl leading-none drop-shadow-[0_3px_3px_rgba(0,24,16,0.5)]"
                        >
                          {selectedSegment.icon}
                        </span>
                      )}
                    </span>
                  ))}
                </div>
                <div className="relative mt-3 flex items-end justify-between gap-3 border-t border-white/15 pt-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/60">
                      Um presente para você
                    </p>
                    <p className="mt-1 truncate text-sm font-semibold sm:text-base">
                      {reward || "Seu prêmio especial"}
                    </p>
                  </div>
                  <span className="grid size-12 shrink-0 place-items-center rounded-xl border-2 border-white/80 bg-white text-[#064b32] shadow-sm">
                    <QrCode aria-hidden="true" className="size-8" />
                  </span>
                </div>
              </div>
            </div>
            <p className="mt-2 text-center text-xs font-medium text-white/75">
              Prévia ilustrativa · você escolhe o nome, a cor e o presente
            </p>
          </section>

          <section className="rounded-[1.8rem] border border-white/20 bg-[#087047]/90 p-5 shadow-[0_18px_40px_-24px_rgba(0,53,34,0.7)] sm:p-6">
            {busy ? (
              <div className="flex min-h-[430px] flex-col justify-center py-6" aria-live="polite">
                <p className="text-center text-2xl font-extrabold">Criando o seu cartão</p>
                <ul className="mx-auto mt-7 w-full max-w-sm space-y-3">
                  {loadingItems.map((item, index) => {
                    const complete = index < loadingStage;
                    const active = index === loadingStage && loadingStage < loadingItems.length;
                    return (
                      <li
                        key={item}
                        className={`flex items-center gap-3 text-sm font-semibold transition-colors ${complete ? "text-[#b2f2c6]" : active ? "text-white" : "text-white/55"}`}
                      >
                        <span
                          className={`grid size-7 shrink-0 place-items-center rounded-full border-2 ${complete ? "border-[#42d392] bg-[#42d392] text-[#07573c]" : active ? "animate-pulse border-[#42d392]" : "border-white/35"}`}
                        >
                          {complete && <Check aria-hidden="true" className="size-4" />}
                        </span>
                        {item}
                      </li>
                    );
                  })}
                </ul>
                <div className="mx-auto mt-7 h-2 w-full max-w-sm overflow-hidden rounded-full bg-white/15">
                  <span
                    className="block h-full rounded-full bg-[#42d392] transition-[width] duration-500"
                    style={{
                      width: `${Math.max(12, (loadingStage / loadingItems.length) * 100)}%`,
                    }}
                  />
                </div>
                <p className="mt-4 text-center text-sm text-white/75">
                  Estamos preparando a sua loja. Não feche esta tela.
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-4">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/75">
                    Vamos criar sua fidelidade
                  </p>
                  <span className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold text-white">
                    {journeyStage + 1} de 3
                  </span>
                </div>
                <div
                  className="mt-4 grid grid-cols-3 gap-2"
                  aria-label={`Etapa ${journeyStage + 1} de 3`}
                >
                  {[0, 1, 2].map((item) => (
                    <span
                      key={item}
                      className={`h-1.5 rounded-full transition-colors ${item <= journeyStage ? "bg-[#ffe078]" : "bg-white/20"}`}
                    />
                  ))}
                </div>

                <form
                  onSubmit={
                    step === 4
                      ? activate
                      : (event) => {
                          event.preventDefault();
                          setStep((current) => Math.min(current + 1, 4));
                        }
                  }
                  className="mt-7"
                >
                  <h1 className="text-[1.7rem] font-extrabold leading-tight tracking-tight text-white sm:text-3xl">
                    {step === 0
                      ? "Cartão fidelidade digital da sua empresa"
                      : step === 1
                        ? "O que você faz?"
                        : step === 2
                          ? "Deixe com a sua cara"
                          : step === 3
                            ? "Escolha o prêmio e os carimbos"
                            : "Seu cartão está quase pronto"}
                  </h1>
                  {step !== 0 && (
                    <p className="mt-2 text-sm leading-6 text-white/80 sm:text-base">
                      {step === 1
                        ? "Escolha o segmento para adaptar o visual do cartão ao seu negócio."
                        : step === 2
                          ? "Adicione a logo e escolha a cor do cartão."
                          : step === 3
                            ? "Defina o presente e quantos carimbos o cliente precisa juntar."
                            : "Crie seu acesso para guardar tudo e abrir o painel."}
                    </p>
                  )}

                  {step === 0 && (
                    <div className="mt-5 space-y-5">
                      <label className="block text-sm font-semibold text-white">
                        Como se chama o seu negócio?
                        <input
                          autoFocus
                          required
                          minLength={2}
                          maxLength={80}
                          value={name}
                          onChange={(event) => setName(event.target.value)}
                          placeholder="Ex.: Ateliê da Vila"
                          className="mt-2 min-h-14 w-full rounded-2xl border-2 border-[#ffe078] bg-[#064b32] px-4 text-base font-medium text-white outline-none transition placeholder:font-normal placeholder:text-white/45 focus:ring-4 focus:ring-[#ffe078]/20"
                        />
                      </label>
                      <fieldset>
                        <legend className="text-sm font-semibold text-white">
                          Quantos clientes vão usar o cartão?
                        </legend>
                        <p className="mt-1 text-xs text-white/70">Pode ser uma média.</p>
                        <div className="mt-3 grid grid-cols-2 gap-2">
                          {["Até 50", "Até 150", "Até 1.500", "Mais de 1.500"].map((range) => (
                            <label
                              key={range}
                              className={`grid min-h-12 cursor-pointer place-items-center rounded-2xl border px-2 text-sm font-bold transition ${customerRange === range ? "border-[#ffe078] bg-[#ffe078] text-[#0d684b]" : "border-white/20 bg-[#064b32] text-white hover:bg-white/10"}`}
                            >
                              <input
                                type="radio"
                                name="customer-range"
                                value={range}
                                checked={customerRange === range}
                                onChange={() => setCustomerRange(range)}
                                className="sr-only"
                              />
                              {range}
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    </div>
                  )}

                  {step === 1 && (
                    <div className="mt-5">
                      <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                        {segments.map((segment) => {
                          const chosen = business === segment.id;
                          return (
                            <button
                              key={segment.id}
                              type="button"
                              aria-pressed={chosen}
                              onClick={() => {
                                setBusiness(segment.id);
                                setColor(segment.color);
                              }}
                              className={`flex min-h-[82px] flex-col items-center justify-center gap-1 rounded-2xl border px-1.5 py-2 text-center transition duration-200 hover:-translate-y-0.5 hover:bg-white/10 ${chosen ? "border-[#ffe078] bg-white/10 shadow-[0_0_0_1px_#ffe078,0_8px_18px_-10px_rgba(0,0,0,.65)]" : "border-white/15 bg-[#064b32]/80"}`}
                            >
                              <span
                                aria-hidden="true"
                                className="text-[1.65rem] leading-none drop-shadow-[0_4px_5px_rgba(0,0,0,.3)]"
                              >
                                {segment.icon}
                              </span>
                              <span className="text-[11px] font-bold leading-tight sm:text-xs">
                                {segment.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {step === 2 && (
                    <div className="mt-6 space-y-5">
                      <label className="flex min-h-20 cursor-pointer items-center gap-4 rounded-2xl border border-white/20 bg-[#064b32] p-4 transition hover:bg-white/10">
                        {logoPreview ? (
                          <img
                            src={logoPreview}
                            alt="Prévia da logo"
                            className="size-14 rounded-xl object-cover"
                          />
                        ) : (
                          <span className="grid size-14 place-items-center rounded-xl border border-dashed border-white/35 bg-white/5">
                            <ImagePlus aria-hidden="true" className="size-6 text-[#ffe078]" />
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-bold">Logo da loja</span>
                          <span className="mt-1 block truncate text-xs font-normal text-white/70">
                            {logoFile?.name ?? "Escolher uma imagem"}
                          </span>
                        </span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/svg+xml"
                          onChange={(event) => setLogoFile(event.target.files?.[0] ?? null)}
                          className="sr-only"
                        />
                      </label>
                      <label className="flex items-center justify-between rounded-2xl border border-white/20 bg-white/5 px-4 py-3 text-sm font-semibold text-white">
                        Cor do cartão
                        <span className="flex items-center gap-2 text-xs font-medium text-white/75">
                          {color.toUpperCase()}
                          <input
                            aria-label="Cor do cartão"
                            type="color"
                            value={color}
                            onChange={(event) => setColor(event.target.value)}
                            className="size-9 cursor-pointer rounded-xl border-0 bg-transparent p-0"
                          />
                        </span>
                      </label>
                      <p className="text-xs leading-5 text-white/70">
                        A logo e a cor também podem ser alteradas depois em Configurações.
                      </p>
                    </div>
                  )}

                  {step === 3 && (
                    <div className="mt-6 space-y-5">
                      <label className="block text-sm font-semibold text-white">
                        Prêmio para quem completar
                        <input
                          required
                          minLength={2}
                          maxLength={120}
                          value={reward}
                          onChange={(event) => setReward(event.target.value)}
                          placeholder="Ex.: Um café por conta da casa"
                          className="mt-2 min-h-13 w-full rounded-2xl border border-white/25 bg-[#064b32] px-4 text-base font-normal text-white outline-none transition placeholder:text-white/45 focus:border-[#ffe078] focus:ring-4 focus:ring-[#ffe078]/15"
                        />
                      </label>
                      <fieldset>
                        <legend className="text-sm font-semibold text-white">
                          Quantos carimbos para ganhar?
                        </legend>
                        <div className="mt-2 grid grid-cols-3 gap-2.5">
                          {[5, 8, 10].map((count) => (
                            <label
                              key={count}
                              className={`grid min-h-12 cursor-pointer place-items-center rounded-2xl border text-sm font-bold transition ${required === String(count) ? "border-[#ffe078] bg-[#ffe078] text-[#0d684b] shadow-sm" : "border-white/25 text-white hover:bg-white/10"}`}
                            >
                              <input
                                type="radio"
                                name="stamps"
                                value={count}
                                checked={required === String(count)}
                                onChange={(event) => setRequired(event.target.value)}
                                className="sr-only"
                              />
                              {count} carimbos
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    </div>
                  )}

                  {step === 4 && (
                    <div className="mt-6 space-y-4">
                      <div className="rounded-2xl border border-white/15 bg-white/10 p-4">
                        <p className="font-semibold text-white">{name}</p>
                        <p className="mt-1 text-sm text-white/75">
                          {selectedSegment.label} · {customerRange} clientes
                          <br />
                          {reward} · {required} carimbos
                        </p>
                      </div>
                    </div>
                  )}

                  {step === 4 && (
                    <div className="mt-6 space-y-4">
                      <label className="block text-sm font-semibold text-white">
                        Seu WhatsApp com DDD
                        <input
                          required
                          type="tel"
                          autoComplete="tel"
                          inputMode="tel"
                          value={ownerWhatsapp}
                          maxLength={16}
                          onChange={(event) => {
                            const input = event.currentTarget;
                            const caret = input.selectionStart ?? input.value.length;
                            const digitCount = input.value
                              .slice(0, caret)
                              .replace(/\D/g, "").length;
                            const formatted = formatOwnerWhatsapp(input.value);
                            setOwnerWhatsapp(formatted);
                            requestAnimationFrame(() => {
                              const nextCaret = caretAfterPhoneDigits(formatted, digitCount);
                              ownerWhatsappInput.current?.setSelectionRange(nextCaret, nextCaret);
                            });
                          }}
                          ref={ownerWhatsappInput}
                          placeholder="(11) 99999-9999"
                          className="mt-2 min-h-13 w-full rounded-2xl border border-white/25 bg-[#064b32] px-4 text-base font-normal text-white outline-none transition placeholder:text-white/45 focus:border-[#ffe078] focus:ring-4 focus:ring-[#ffe078]/15"
                        />
                        <span className="mt-2 block text-xs font-normal leading-5 text-white/70">
                          Usaremos esse número para suporte e avisos sobre sua conta Fidely. Ele não
                          aparece no cartão dos seus clientes.
                        </span>
                      </label>
                      {!signedIn && (
                        <>
                          <label className="block text-sm font-semibold text-white">
                            E-mail
                            <input
                              required
                              type="email"
                              autoComplete="email"
                              value={email}
                              onChange={(event) => setEmail(event.target.value)}
                              className="mt-2 min-h-13 w-full rounded-2xl border border-white/25 bg-[#064b32] px-4 text-base font-normal text-white outline-none transition focus:border-[#ffe078] focus:ring-4 focus:ring-[#ffe078]/15"
                            />
                          </label>
                          <label className="block text-sm font-semibold text-white">
                            Senha{" "}
                            <span className="font-normal text-[#9693a0]">
                              (mínimo 8 caracteres)
                            </span>
                            <span className="relative mt-2 block">
                              <input
                                required
                                type={showPassword ? "text" : "password"}
                                minLength={8}
                                autoComplete="new-password"
                                value={password}
                                onChange={(event) => setPassword(event.target.value)}
                                className="min-h-13 w-full rounded-2xl border border-white/25 bg-[#064b32] px-4 pr-12 text-base font-normal text-white outline-none transition focus:border-[#ffe078] focus:ring-4 focus:ring-[#ffe078]/15"
                              />
                              <button
                                type="button"
                                aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                                aria-pressed={showPassword}
                                onClick={() => setShowPassword((visible) => !visible)}
                                className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-2xl text-white/75 transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ffe078]"
                              >
                                {showPassword ? (
                                  <EyeOff aria-hidden="true" className="size-5" />
                                ) : (
                                  <Eye aria-hidden="true" className="size-5" />
                                )}
                              </button>
                            </span>
                          </label>
                        </>
                      )}
                      {signedIn && !checkingAccess && (
                        <p className="rounded-2xl bg-white/10 p-4 text-sm text-white">
                          Sua conta está conectada. Vamos confirmar se ela já tem uma loja antes de
                          continuar.
                        </p>
                      )}
                      <label className="flex items-start gap-3 rounded-2xl border border-white/20 p-4 text-sm leading-6 text-white/85">
                        <input
                          required
                          type="checkbox"
                          checked={termsAccepted}
                          onChange={(event) => setTermsAccepted(event.target.checked)}
                          className="mt-1 size-4 shrink-0 accent-[#ffe078]"
                        />
                        <span>
                          Li e aceito os{" "}
                          <Link to="/termos" className="font-semibold text-[#ffe078] underline">
                            termos de uso
                          </Link>{" "}
                          e a{" "}
                          <Link
                            to="/privacidade"
                            className="font-semibold text-[#ffe078] underline"
                          >
                            política de privacidade
                          </Link>
                          .
                        </span>
                      </label>
                      <p className="text-xs leading-5 text-white/75">
                        Seu teste grátis dura 7 dias. Nenhuma cobrança é feita nesta etapa.
                      </p>
                    </div>
                  )}

                  {message && (
                    <p
                      role="alert"
                      className="mt-5 rounded-2xl border border-red-200/60 bg-red-50 p-4 text-sm leading-6 text-red-900"
                    >
                      {message}
                    </p>
                  )}
                  <div className="mt-7 flex gap-3">
                    {step > 0 && (
                      <button
                        type="button"
                        onClick={() => setStep((current) => current - 1)}
                        className="inline-flex min-h-13 items-center justify-center gap-2 rounded-2xl border border-white/30 px-4 text-sm font-semibold text-white transition hover:bg-white/10"
                      >
                        <ArrowLeft aria-hidden="true" className="size-4" />
                        Voltar
                      </button>
                    )}
                    <button
                      disabled={busy || (step === 4 && checkingAccess)}
                      className="inline-flex min-h-13 flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-b from-white to-[#edfff4] px-5 text-base font-extrabold text-[#087047] shadow-[0_8px_18px_-10px_rgba(0,32,20,0.55)] transition hover:brightness-95 disabled:cursor-wait disabled:opacity-60"
                    >
                      {busy
                        ? "Preparando sua loja…"
                        : step === 4
                          ? "Criar meu cartão"
                          : "Continuar"}
                      {!busy && <ArrowRight aria-hidden="true" className="size-4" />}
                    </button>
                  </div>
                </form>
              </>
            )}
          </section>
        </div>

        <p className="relative mt-5 text-center text-sm text-white/85">
          Já tem uma loja?{" "}
          <Link to="/entrar" className="font-semibold text-[#ffe078] underline underline-offset-4">
            Entrar na minha conta
          </Link>
        </p>
      </div>
    </main>
  );
}
