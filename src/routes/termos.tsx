import { createFileRoute, Link } from "@tanstack/react-router";
import { BrandMark } from "@/components/brand-mark";

export const Route = createFileRoute("/termos")({ component: TermsPage });

function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-10 text-[#111a38]">
      <Link to="/" className="font-extrabold text-[#14255c]">
        <BrandMark />
      </Link>
      <h1 className="mt-7 text-3xl font-extrabold text-[#14255c]">Termos de uso</h1>
      <p className="mt-3 text-sm text-slate-500">
        Rascunho para revisão jurídica antes de publicar.
      </p>
      <div className="mt-6 space-y-4 leading-7 text-slate-700">
        <p>
          O cartão registra visitas e carimbos conforme as regras definidas pela loja. Um carimbo só
          vale depois da confirmação de alguém da equipe.
        </p>
        <p>
          A loja é responsável por informar as regras do programa, entregar os prêmios anunciados e
          atender pedidos relacionados aos dados pessoais.
        </p>
        <p>
          Não informe senhas, dados bancários ou informações que não sejam necessárias para seu
          cartão. O serviço não solicita dados de cartão de crédito aos clientes finais.
        </p>
      </div>
    </main>
  );
}
