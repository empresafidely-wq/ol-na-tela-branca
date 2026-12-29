# Progresso do Carimbou

## Etapas concluídas no código

- Etapa 1: criação de loja, entrada por código, painel inicial e personalização do cartão.
- Etapa 2: cadastro de cliente, pedido de carimbo, aprovação, estorno, entrega do prêmio e novo ciclo.
- Etapa 3: cartão do cliente, recuperação com liberação da loja, links pessoais, clientes, mensagens manuais pelo WhatsApp, equipe, configurações e métricas.
- Etapa 4: página inicial, planos de teste grátis, termos e privacidade em rascunho, manifest e service worker sem cache de dados pessoais.

## O que ainda depende de configuração ou implementação

- As migrations de base e operação, mais os privilégios autenticados da `20261229000400_authenticated_table_access.sql`, foram aplicados/verificados no Supabase conectado.
- O cadastro público, a recuperação e o convite precisam da chave privada no servidor Lovable. O código aceita `CARIMBOU_SUPABASE_SECRET_KEY` e também o nome `KEYSUP` já usado na configuração do projeto; nunca usar `VITE_`.
- Stripe Checkout e webhook verificado não estão implementados. Somente o teste grátis está disponível e a tela informa que cobrança está desativada.
- O painel mostra/imprime o QR público da loja; o cliente escaneia no próprio celular e o check-in aparece para a equipe confirmar.
- Privacidade e termos são rascunhos operacionais que precisam de revisão antes da publicação.
- Não foi possível validar iPhone, Android ou navegador interno do Instagram nesta sessão.

## Verificações finais

- `pnpm run lint`: passou, com 6 avisos preexistentes de Fast Refresh em componentes da interface.
- `pnpm run typecheck`: passou.
- `pnpm run test`: passou; 3 testes em 2 arquivos. A cobertura não inclui operação ponta a ponta de Auth, sessão do cliente, QR físico ou aparelho real.
- `pnpm run build`: passou.
- Supabase: nenhuma migration foi aplicada ao banco nesta sessão.

## Próximos passos para ativar

1. No Supabase existente, confira o histórico e aplique somente migrations ainda não aplicadas, em ordem.
2. Configure `CARIMBOU_SUPABASE_SECRET_KEY` apenas nos segredos do servidor usado pela publicação e teste cadastro e recuperação.
3. Para convites, confira também o envio de e-mail do Supabase.
4. Antes de cobrar, implementar Checkout e webhook Stripe em modo de teste.
5. Testar QR do balcão, check-in, aprovação de carimbo, recuperação e ciclo de prêmio em celulares reais.
