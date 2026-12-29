# Configuração pendente

## Projeto Supabase existente

1. Abra o projeto já conectado, com referência `fwyyvumycwfltuozezsi`.
2. Confira o histórico de migrations e aplique, nessa ordem, somente as que ainda não constam como aplicadas: `20261229000100_carimbou_base.sql`, `20261229000200_customer_stamps.sql` e `20261229000300_access_and_operations.sql`.
3. Confirme RLS nas tabelas e teste com contas separadas de dono e atendente.
4. Configure Auth para enviar códigos de entrada por e-mail. Convites de atendentes também dependem do envio de e-mail do Supabase.
5. Configure backup diário e teste uma restauração antes de usar com lojas reais. Confirme a retenção incluída no plano.

As migrations acrescentam objetos e funções; não removem registros. Não rode SQL manualmente em tabelas de produção sem conferir o histórico. Nenhuma migration foi aplicada ao banco durante esta sessão.

## Segredos do servidor

Para habilitar cadastro do cliente, cookie de sessão, pedido de carimbo pelo cartão e recuperação, configure estes valores no ambiente privado do servidor:

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `CARIMBOU_SUPABASE_SECRET_KEY` (Lovable rejeita nomes que começam com `SUPABASE_`)

Nunca use `VITE_` em uma chave privada, nem coloque a chave de serviço no navegador ou no Git. Sem ela, as ações de cliente permanecem desativadas com aviso.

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

- QR para imprimir e câmera ainda faltam.
- `/privacidade` e `/termos` são rascunhos e precisam da revisão da loja e de orientação jurídica.
- Ainda não houve teste de backup, recuperação de dados ou aparelhos físicos.
