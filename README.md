# Carimbou

Aplicativo de cartão fidelidade digital para pequenos negócios. O cliente usa um QR pelo navegador; a equipe gerencia carimbos e prêmios no painel.

## Stack

- TanStack Start, React e TypeScript
- Tailwind CSS
- Supabase Auth e Postgres com RLS
- Stripe de teste planejado; Checkout permanece desativado até a integração ser concluída

## Desenvolvimento local

Requer Node.js e pnpm. O projeto usa o Supabase já conectado.

```sh
pnpm install
pnpm dev
```

Verificações:

```sh
pnpm run typecheck
pnpm run lint
pnpm run test
pnpm run build
```

## Variáveis

Copie `.env.example` para `.env` e preencha somente valores do projeto existente.

- `VITE_SUPABASE_URL`, `VITE_SUPABASE_PROJECT_ID`, `VITE_SUPABASE_PUBLISHABLE_KEY`: cliente no navegador
- `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY`: funções de servidor
- `SUPABASE_SERVICE_ROLE_KEY`: somente servidor; necessária para cadastro, sessão e recuperação de clientes
- `STRIPE_SECRET_KEY` (`sk_test_...`) e `STRIPE_WEBHOOK_SECRET` (`whsec_...`): reservadas para Stripe de teste; Checkout ainda não está ativo

Nunca use `VITE_` em uma chave privada. Não publique `.env`.

## Supabase existente

As migrations estão em `supabase/migrations/`. Confira no painel do Supabase se as migrations `20261229000100`, `20261229000200` e `20261229000300` já foram aplicadas antes de enviar novas. Use o mesmo projeto Supabase conectado ao app; não crie outro. As migrations acrescentam tabelas, campos e funções, sem apagar registros existentes.

Depois de aplicar, teste login por e-mail, criação de loja, cadastro de cliente, carimbo e recuperação. O projeto precisa de `SUPABASE_SERVICE_ROLE_KEY` no ambiente do servidor para liberar os fluxos do cliente. A chave pública, sozinha, não pode executar funções administrativas.

## Estado atual

- O painel contém clientes, pedidos, métricas, mensagens, equipe, configurações e planos.
- Cartão público, sessão e recuperação usam funções de servidor e cookies `HttpOnly`; esses fluxos permanecem desativados sem a chave privada de servidor.
- O sistema registra a abertura do WhatsApp, mas não afirma que a mensagem foi enviada.
- Só o teste grátis fica disponível. Stripe Checkout e webhook ainda não foram implementados.
- QR imprimível, leitura de câmera, testes ponta a ponta com Supabase e validação em aparelhos reais ainda precisam ser concluídos.

Veja [o guia do dono](docs/guia-do-dono.md), [a configuração](docs/configurar.md) e [o progresso](docs/progresso.md).
