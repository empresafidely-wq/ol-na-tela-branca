# Configuração pendente

## Projeto Supabase existente

1. Abra o projeto já conectado, com referência `fwyyvumycwfltuozezsi`.
2. Confira o histórico de migrations e aplique, nessa ordem, somente as que ainda não constam como aplicadas: `20261229000100_carimbou_base.sql`, `20261229000200_customer_stamps.sql`, `20261229000300_access_and_operations.sql` e `20261229000400_authenticated_table_access.sql`.
3. Confirme RLS nas tabelas e teste com contas separadas de dono e atendente.
4. Para criar acesso sem confirmação por e-mail, abra **Authentication → Sign In / Providers → Email** e desligue **Confirm email**. Isso reduz a verificação de novos cadastros; mantenha senha forte e limite de tentativas ativados. Para login por código e convites, configure o envio de e-mail do Supabase.
5. Configure backup diário e teste uma restauração antes de usar com lojas reais. Confirme a retenção incluída no plano.

As migrations acrescentam objetos e funções; não removem registros. A migration `20261229000400_authenticated_table_access.sql` só concede privilégios de tabela ao papel `authenticated`; RLS continua limitando os dados por loja. A alteração equivalente já foi aplicada no projeto conectado e o painel foi verificado carregando a loja. As migrations `001` a `003` já estavam no banco.

## Segredos do servidor

Para habilitar cadastro do cliente, cookie de sessão, pedido de carimbo pelo cartão e recuperação, configure estes valores no ambiente privado do servidor:

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `CARIMBOU_SUPABASE_SECRET_KEY` (nome recomendado; `KEYSUP` também é aceito para preservar o nome já criado na Lovable)

Nunca use `VITE_` em uma chave privada, nem coloque a chave de serviço no navegador ou no Git. Use como valor a chave secreta/service role do projeto conectado. Sem ela, as ações de cliente permanecem desativadas com aviso.

## Stripe

Checkout e webhook ainda não estão implementados, então os planos pagos continuam indisponíveis. Quando a integração estiver pronta, use apenas credenciais de teste:

- `STRIPE_SECRET_KEY` com prefixo `sk_test_`
- `STRIPE_WEBHOOK_SECRET` com prefixo `whsec_`

Armazene ambos como segredos do servidor, configure uma URL de webhook de teste e valide a assinatura antes de alterar uma assinatura no banco. Não coloque essas chaves em `VITE_`.

## Domínio e publicação

- Conecte a Lovable ao repositório `empresafidely-wq/ol-na-tela-branca` com a branch `main`.
- Publique em HTTPS. Cookies do cartão usam `Secure` em produção.
- Atualize as URLs permitidas do Supabase Auth para o domínio publicado e mantenha a URL local somente para desenvolvimento.
- Teste `/c/{loja}`, entrada por e-mail e painel no domínio final.

## Limitações para revisar

- O painel mostra e imprime o QR público da loja. O cliente usa o próprio celular; o check-in aparece no painel para a equipe confirmar.
- `/privacidade` e `/termos` são rascunhos e precisam da revisão da loja e de orientação jurídica.
- Ainda não houve teste de backup, recuperação de dados ou aparelhos físicos.
