# Progresso do Carimbou

## Implementado no código

- Etapa 1: páginas de criação de loja, entrada por código, painel inicial e personalização do cartão.
- Etapa 2: migration de cadastro de cliente, pedido de carimbo, aprovação, estorno, entrega e novo ciclo.
- Etapa 3: tela de cartão, acesso pessoal, recuperação com código, clientes, mensagens manuais pelo WhatsApp, equipe, configurações e métricas.
- Etapa 4: página inicial, planos de teste grátis, termos e privacidade em rascunho, manifest e service worker sem cache de dados pessoais.

## O que ainda não está pronto para uso real

- A migration `20261229000300_access_and_operations.sql` ainda precisa ser aplicada e validada no Supabase conectado.
- `SUPABASE_SERVICE_ROLE_KEY` não está configurada no ambiente observado. Cadastro do cliente, recuperação e convite por e-mail ficam bloqueados até a chave existir somente no servidor.
- Stripe Checkout e webhook verificado não estão implementados. Só o teste grátis aparece; o painel informa que cobrança está desativada.
- Falta QR em arquivo para impressão e leitura do QR pela câmera; a busca manual e o QR por endereço estão disponíveis.
- Privacidade e termos são rascunhos operacionais e precisam de revisão antes da publicação.
- Nenhum fluxo foi validado em iPhone, Android ou navegador interno do Instagram.

## Verificações

- TypeScript: `pnpm exec tsc --noEmit` passou durante a implementação.
- Lint: arquivos da aplicação passaram; o lint geral passou com avisos em componentes UI existentes.
- Teste automatizado atual: 1 teste de roteamento. Não cobre Postgres, Auth, permissões, cookies, Stripe ou ponta a ponta.
- Build de produção: passou antes das correções finais; repetir antes dos commits das etapas 3 e 4.
- Banco: não foi alterado nesta sessão; as migrations não foram aplicadas.

## Próximos passos

1. Conferir o histórico e aplicar as três migrations no projeto Supabase já conectado.
2. Configurar `SUPABASE_SERVICE_ROLE_KEY` como segredo do servidor e testar os fluxos de cliente.
3. Implementar e testar o QR imprimível e leitura de câmera.
4. Implementar e validar Checkout e webhook Stripe em modo de teste antes de habilitar planos pagos.
5. Automatizar os casos da seção 17 da especificação e testar aparelhos reais.
