import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { redeemPersonalLink } from "@/lib/customer.server";

export const Route = createFileRoute("/acesso/$token")({
  loader: ({ params }) => redeemPersonalLink({ data: { token: params.token } }),
  component: PersonalAccessPage,
});

function PersonalAccessPage() {
  const result = Route.useLoaderData() as {
    configured: boolean;
    card: unknown;
    slug: string | null;
  };
  const navigate = useNavigate();
  useEffect(() => {
    if (result.configured && result.slug && result.card)
      void navigate({ to: "/cartao/$slug", params: { slug: result.slug }, replace: true });
  }, [navigate, result]);
  return (
    <main className="grid min-h-screen place-items-center bg-[#f7f8fc] px-4 text-center">
      <section className="max-w-md rounded-3xl bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-[#14255c]">Abrindo seu cartão…</h1>
        {!result.configured && (
          <p role="status" className="mt-3 text-slate-600">
            A abertura está indisponível até a loja concluir a configuração segura do servidor.
          </p>
        )}
        {result.configured && !result.card && (
          <>
            <p className="mt-3 text-slate-600">
              Este link venceu ou já foi usado. Peça à loja para enviar um novo.
            </p>
            <Link
              to="/"
              className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[#14255c] px-5 font-bold text-white"
            >
              Voltar ao início
            </Link>
          </>
        )}
      </section>
    </main>
  );
}
