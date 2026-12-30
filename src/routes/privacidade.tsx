import { createFileRoute, Link } from "@tanstack/react-router";
import { BrandMark } from "@/components/brand-mark";

export const Route = createFileRoute("/privacidade")({ component: PrivacyPage });

function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-10 text-[#111a38]">
      <Link to="/" className="font-extrabold text-[#14255c]">
        <BrandMark />
      </Link>
      <h1 className="mt-7 text-3xl font-extrabold text-[#14255c]">Privacidade</h1>
      <p className="mt-3 text-sm text-slate-500">
        Rascunho operacional — a loja deve revisar e preencher os dados de contato antes de
        publicar.
      </p>
      <div className="mt-6 space-y-4 leading-7 text-slate-700">
        <p>
          A loja usa seu nome e WhatsApp para localizar seu cartão fidelidade, registrar carimbos e
          entregar prêmios.
        </p>
        <p>
          Para criar uma conta de estabelecimento, o Fidely também coleta o WhatsApp do responsável
          para suporte e avisos relacionados à conta. Esse contato não aparece no cartão dos
          clientes.
        </p>
        <p>
          O aceite de ofertas é opcional e separado. Você pode retirar esse aceite ou pedir para a
          loja remover seus dados pessoais. A loja mantém os registros do programa sem identificação
          pessoal quando isso for necessário para preservar a contabilidade de carimbos.
        </p>
        <p>
          Para pedir acesso, correção ou remoção dos seus dados, fale diretamente com a loja pelo
          canal informado por ela.
        </p>
        <p>
          Antes de publicar, a loja deve informar seu nome empresarial, contato do responsável,
          prazo de retenção, canal de atendimento e política de backup.
        </p>
      </div>
    </main>
  );
}
