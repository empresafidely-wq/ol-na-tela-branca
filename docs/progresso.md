# Progresso do Carimbou

## Etapas concluídas no código

- Etapa 1: criação de loja, entrada por código, painel inicial e personalização do cartão.
- Etapa 2: cadastro de cliente, pedido de carimbo, aprovação, estorno, entrega do prêmio e novo ciclo.
- Etapa 3: cartão do cliente, recuperação com liberação da loja, links pessoais, clientes, mensagens manuais pelo WhatsApp, equipe, configurações e métricas.
- Etapa 4: página inicial, planos de teste grátis, termos e privacidade em rascunho, manifest e service worker sem cache de dados pessoais.

## O que ainda depende de configuração ou implementação

- A migration `20261229000300_access_and_operations.sql` está no repositório, mas ainda precisa ser aplicada e validada no projeto Supabase conectado.
- O cadastro público, a recuperação e o convite precisam da chave privada no servidor Lovable. O código aceita `CARIMBOU_SUPABASE_SECRET_KEY` e também o nome `KEYSUP` já usado na configuração do projeto; nunca usar `VITE_`.
- Stripe Checkout e webhook verificado não estão implementados. Somente o teste grátis está disponível e a tela informa que cobrança está desativada.
- O painel mostra e imprime o QR público da loja. Leitura do QR pela câmera da equipe ainda falta; busca manual está disponível.
- Privacidade e termos são rascunhos operacionais que precisam de revisão antes da publicação.
- Não foi possível validar iPhone, Android ou navegador interno do Instagram nesta sessão.

## Verificações finais

- `pnpm run lint`: passou, com 6 avisos preexistentes de Fast Refresh em componentes da interface.
- `pnpm run typecheck`: passou.
- `pnpm run test`: passou; 1 teste de roteamento. A cobertura não inclui banco, Auth, permissões, cookies, Stripe ou testes ponta a ponta.
- `pnpm run build`: passou.
- Supabase: nenhuma migration foi aplicada ao banco nesta sessão.

## Próximos passos para ativar

1. No Supabase existente, confira o histórico e aplique somente migrations ainda não aplicadas, em ordem.
2. Configure `CARIMBOU_SUPABASE_SECRET_KEY` apenas nos segredos do servidor usado pela publicação e teste cadastro e recuperação.
3. Para convites, confira também o envio de e-mail do Supabase.
4. Antes de cobrar, implementar Checkout e webhook Stripe em modo de teste.
5. Implementar QR imprimível e leitura por câmera e testar em aparelhos reais.
