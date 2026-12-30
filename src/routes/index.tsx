import { Link, createFileRoute } from "@tanstack/react-router";
import { Scissors } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Fidely — fidelidade simples para sua loja" },
      { name: "description", content: "Crie um cartão fidelidade digital para seus clientes." },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  return (
    <main className="min-h-screen bg-[#f7f8fc] text-[#111a38]">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <a href="/" className="text-2xl font-extrabold tracking-tight text-[#14255c]">
          <BrandMark />
        </a>
        <Link
          to="/entrar"
          className="min-h-11 rounded-xl px-5 py-2.5 font-semibold text-[#14255c] hover:bg-white"
        >
          Entrar
        </Link>
      </header>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-20 pt-10 md:grid-cols-[1.1fr_.9fr] md:pt-20">
        <div>
          <p className="mb-4 inline-flex rounded-full bg-[#fff0ea] px-4 py-2 text-sm font-semibold text-[#a93610]">
            Fidelidade que cabe no balcão
          </p>
          <h1 className="max-w-2xl text-4xl font-extrabold leading-tight tracking-tight text-[#14255c] sm:text-6xl">
            Mais clientes voltando. Menos cartão de papel.
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-8 text-slate-600">
            Seu cliente guarda o cartão no celular. Você acompanha os carimbos e entrega o prêmio
            com poucos toques.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/criar"
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#ff5c26] px-6 font-bold text-white shadow-sm hover:bg-[#e94b1b]"
            >
              Criar meu cartão
            </Link>
            <Link
              to="/entrar"
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[#cbd2e3] bg-white px-6 font-bold text-[#14255c]"
            >
              Já tenho uma loja
            </Link>
          </div>
          <p className="mt-4 text-sm text-slate-500">
            Comece com o teste grátis. Sem cobrança nesta etapa.
          </p>
        </div>
        <div
          className="rounded-[2rem] bg-[#14255c] p-6 text-white shadow-xl sm:p-9"
          aria-label="Exemplo ilustrativo de cartão fidelidade"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="grid size-12 place-items-center rounded-2xl border border-white/20 bg-gradient-to-br from-[#ffcc8a] to-[#e66b52] text-[#14255c] shadow-lg">
                <Scissors aria-hidden="true" className="size-5" />
              </span>
              <div>
                <p className="text-xs font-semibold tracking-wide text-blue-200">
                  CARTÃO FIDELIDADE
                </p>
                <h2 className="mt-1 text-2xl font-bold">Barbearia Estação</h2>
              </div>
            </div>
            <span className="rounded-full bg-white/10 px-3 py-1 text-sm">Exemplo</span>
          </div>
          <p className="mt-8 font-semibold">Complete 8 visitas e ganhe um corte</p>
          <div className="mt-4 grid grid-cols-4 gap-3" aria-hidden="true">
            {Array.from({ length: 8 }, (_, i) => (
              <span
                key={i}
                className={`grid aspect-square place-items-center rounded-2xl border border-white/20 text-lg font-bold ${i < 3 ? "bg-[#ff5c26]" : "bg-white/5"}`}
              >
                {i < 3 ? "✓" : i + 1}
              </span>
            ))}
          </div>
          <p className="mt-5 text-sm text-blue-100">
            O exemplo mostra só o formato do cartão; nenhum cliente ou resultado é real.
          </p>
        </div>
      </section>
      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto grid max-w-6xl gap-6 px-5 py-10 sm:grid-cols-3">
          {["Você cria o cartão", "O cliente lê o QR", "Você carimba e entrega"].map(
            (title, index) => (
              <div key={title} className="rounded-2xl bg-[#f7f8fc] p-5">
                <span className="grid size-9 place-items-center rounded-full bg-[#14255c] font-bold text-white">
                  {index + 1}
                </span>
                <h3 className="mt-4 font-bold text-[#14255c]">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Um fluxo direto, acompanhado pelo painel da sua loja.
                </p>
              </div>
            ),
          )}
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-8 px-5 py-12 md:grid-cols-[1fr_.8fr] md:py-16">
        <div>
          <p className="text-sm font-bold uppercase tracking-wide text-[#ff5c26]">
            Comece sem cobrança
          </p>
          <h2 className="mt-2 text-3xl font-extrabold text-[#14255c]">
            Seu primeiro cartão é grátis para testar.
          </h2>
          <p className="mt-3 max-w-xl leading-7 text-slate-600">
            Crie o programa, convide clientes pelo QR e acompanhe os carimbos no painel. O teste
            grátis não pede dados de cartão.
          </p>
          <Link
            to="/criar"
            className="mt-5 inline-flex min-h-12 items-center rounded-xl bg-[#ff5c26] px-6 font-bold text-white"
          >
            Criar meu cartão
          </Link>
        </div>
        <div className="rounded-3xl border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold text-[#14255c]">Perguntas rápidas</h2>
          <details className="mt-4 border-b border-slate-200 pb-4">
            <summary className="cursor-pointer py-2 font-semibold">
              O cliente precisa instalar algo?
            </summary>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Não. Ele abre o QR no navegador do celular.
            </p>
          </details>
          <details className="border-b border-slate-200 py-4">
            <summary className="cursor-pointer py-2 font-semibold">
              O que acontece se trocar de celular?
            </summary>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              A loja pode liberar o acesso de novo. Os carimbos ficam no banco da loja.
            </p>
          </details>
          <details className="pt-4">
            <summary className="cursor-pointer py-2 font-semibold">
              As mensagens são enviadas automaticamente?
            </summary>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Não. O WhatsApp abre com o texto pronto e a loja decide se envia.
            </p>
          </details>
        </div>
      </section>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm text-slate-600">
          <span>
            <BrandMark /> · cartões fidelidade para pequenos negócios
          </span>
          <div className="flex gap-4">
            <Link to="/privacidade" className="underline">
              Privacidade
            </Link>
            <Link to="/termos" className="underline">
              Termos
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
