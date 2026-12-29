import { Link, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Carimbou — fidelidade simples para sua loja" },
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
          Carimbou<span className="text-[#ff5c26]">.</span>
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
            <div>
              <p className="text-sm font-semibold text-blue-200">CARTÃO FIDELIDADE</p>
              <h2 className="mt-2 text-2xl font-bold">Sua barbearia</h2>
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
    </main>
  );
}
