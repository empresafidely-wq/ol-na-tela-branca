# Progresso do Carimbou

## Etapas concluídas no código

- Etapa 1: criação de loja, entrada por código, painel inicial e personalização do cartão.
- Etapa 2: cadastro de cliente, pedido de carimbo, aprovação, estorno, entrega do prêmio e novo ciclo.
- Etapa 3: cartão do cliente, recuperação com liberação da loja, links pessoais, clientes, mensagens manuais pelo WhatsApp, equipe, configurações e métricas.
- Etapa 4: página inicial, planos de teste grátis, termos e privacidade em rascunho, manifest e service worker sem cache de dados pessoais.
- Administração: login restrito a `empresafidely@gmail.com`, visão geral de lojas/clientes/pagamentos, edição de loja e controle dos dias de teste. Plano de R$ 19,90 com fluxos de cartão recorrente e Pix mensal avulso.

## O que ainda depende de configuração ou implementação

- As migrations de base e operação, mais os privilégios autenticados da `20261229000400_authenticated_table_access.sql`, foram aplicados/verificados no Supabase conectado.
- O cadastro público, a recuperação e o convite precisam da chave privada no servidor Lovable. O código aceita `CARIMBOU_SUPABASE_SECRET_KEY` e também o nome `KEYSUP` já usado na configuração do projeto; nunca usar `VITE_`.
- A migration `20261229000600_platform_admin_and_billing.sql` ainda precisa ser aplicada no Supabase conectado. Sem `MERCADOPAGO_ACCESS_TOKEN` e `MERCADOPAGO_WEBHOOK_SECRET`, pagamentos permanecem desativados e o painel explica isso.
- O QR Pix é uma cobrança avulsa mensal. Cartão usa a API de Assinaturas do Mercado Pago e o webhook assinado atualiza o plano.
- O painel mostra/imprime o QR público da loja; o cliente escaneia no próprio celular e o check-in aparece para a equipe confirmar.
- Privacidade e termos são rascunhos operacionais que precisam de revisão antes da publicação.
- Não foi possível validar iPhone, Android ou navegador interno do Instagram nesta sessão.

## Verificações finais

- `pnpm run lint`: passou, com 6 avisos preexistentes de Fast Refresh em componentes da interface.
- `pnpm run typecheck`: passou.
- `pnpm run test`: passou; 3 testes em 2 arquivos. A cobertura não inclui operação ponta a ponta de Auth, sessão do cliente, QR físico ou aparelho real.
- `pnpm run build`: passou.
- Lint passou com 6 avisos preexistentes de Fast Refresh; tipos, suíte de 12 testes e build passaram.
- Supabase: a migration de administração e cobrança foi criada no repositório, mas não foi aplicada ao banco nesta sessão.

## Próximos passos para ativar

1. No Supabase existente, confira o histórico e aplique somente migrations ainda não aplicadas, em ordem.
2. Configure `CARIMBOU_SUPABASE_SECRET_KEY` apenas nos segredos do servidor usado pela publicação e teste cadastro e recuperação.
3. Para convites, confira também o envio de e-mail do Supabase.
4. Adicionar as credenciais de teste do Mercado Pago e cadastrar o webhook HTTPS indicado em `docs/configurar.md`.
5. Testar pré-aprovação do cartão, QR Pix, webhook e renovação antes de usar credenciais de produção.
6. Testar QR do balcão, check-in, aprovação de carimbo, recuperação e ciclo de prêmio em celulares reais.
