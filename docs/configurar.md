# Configuração pendente

## Projeto Supabase existente

1. Abra o projeto já conectado, com referência `fwyyvumycwfltuozezsi`.
2. Confira o histórico de migrations e aplique, nessa ordem, somente as que ainda não constam como aplicadas: `20261229000100_carimbou_base.sql`, `20261229000200_customer_stamps.sql`, `20261229000300_access_and_operations.sql`, `20261229000400_authenticated_table_access.sql`, `20261229000500_customer_snapshot_volatile.sql` e `20261229000600_platform_admin_and_billing.sql`.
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

## Administrador e Mercado Pago

- O administrador inicial é `empresafidely@gmail.com`. A migration `20261229000600_platform_admin_and_billing.sql` registra esse e-mail em uma lista sem acesso pelo navegador. Para entrar em `/admin`, use a conta existente do Supabase Auth desse e-mail.
- A mesma migration cria o padrão de 7 dias, o preço inicial de R$ 19,90, campos de assinatura Mercado Pago e um livro de pagamentos. É aditiva; não apaga dados anteriores.
- Para habilitar os pagamentos, cadastre no ambiente privado do servidor/Lovable `MERCADOPAGO_ACCESS_TOKEN` e `MERCADOPAGO_WEBHOOK_SECRET`. Não use `VITE_` nem salve as chaves no Git.
- No Mercado Pago, configure o webhook HTTPS `https://SEU-DOMINIO/api/mercadopago/webhook`, com eventos de pagamento e pré-aprovação/assinatura. A aplicação valida `x-signature` e só então consulta a API para atualizar o plano.
- Faça primeiro a validação com as credenciais/contas de teste do Mercado Pago. Não configure credenciais reais antes de conferir o retorno, o QR Pix e o webhook.
- Cartão inicia assinatura mensal recorrente. Pix mostra QR Code e copia e cola no painel, mas cada Pix paga uma renovação de um mês e precisa ser pago novamente na próxima renovação; não é uma recorrência automática por Pix.
- A documentação atual do Mercado Pago informa que Pix e boleto em Assinaturas deixam de ser aceitos após 15 de março de 2027 e que Pix Automático não é oferecido em Assinaturas. O fluxo de Pix avulso evita depender dessa modalidade.
- Sem as duas credenciais do Mercado Pago, os botões de pagamento ficam desativados, e nenhum plano é marcado como pago.

Após a migration, verifique `/admin` com `empresafidely@gmail.com`, ajuste o teste padrão se necessário e confira se as lojas e os pagamentos reais aparecem. Para o painel do lojista, abra **Planos** e confirme o status antes de habilitar os clientes reais.

## Domínio e publicação

- Conecte a Lovable ao repositório `empresafidely-wq/ol-na-tela-branca` com a branch `main`.
- Publique em HTTPS. Cookies do cartão usam `Secure` em produção.
- Atualize as URLs permitidas do Supabase Auth para o domínio publicado e mantenha a URL local somente para desenvolvimento.
- Teste `/c/{loja}`, entrada por e-mail e painel no domínio final.

## Limitações para revisar

- O painel mostra e imprime o QR público da loja. O cliente usa o próprio celular; o check-in aparece no painel para a equipe confirmar.
- `/privacidade` e `/termos` são rascunhos e precisam da revisão da loja e de orientação jurídica.
- Ainda não houve teste de backup, recuperação de dados ou aparelhos físicos.
