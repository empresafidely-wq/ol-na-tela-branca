# Guia rápido do dono

## Entrar

Abra `/entrar`, informe seu e-mail e use o código recebido. Se o e-mail não chegar, confira o spam e a configuração de Auth no Supabase.

## Acompanhar a loja

No painel, veja clientes, visitas recentes, pedidos de carimbo e pedidos de recuperação. O painel atualiza por Realtime e consulta de novo a cada 20 segundos como reserva.

## Atender e carimbar

1. O **QR do balcão é da loja**. O cliente aponta a câmera do próprio celular para ele.
2. Na primeira visita, escolhe **Criar meu cartão**, informa nome e WhatsApp e aceita a política. Se já tem cartão, escolhe **Já tenho cartão**. No aparelho que já tem acesso, o cartão abre direto; em outro, a loja libera a recuperação pelo painel.
3. No cartão, o cliente toca em **Fazer check-in e pedir carimbo**. O pedido aparece em **Pedidos esperando** com o nome do cliente.
4. O dono ou atendente confere o cliente no balcão e toca em **Confirmar carimbo**. O QR não carimba sozinho.
5. O banco limita carimbos repetidos por cartão com intervalo mínimo e limite diário. Quando a meta completa, o estabelecimento confirma a entrega do prêmio; o sistema encerra o ciclo e começa outro.

O QR pode ser fotografado ou compartilhado, então sozinho não prova que o cliente está no estabelecimento. A confirmação no painel é o controle para a equipe conferir a visita antes de carimbar.

## Pedidos de clientes

- **Carimbo:** confira o cliente e aprove ou recuse.
- **Recuperação:** peça o número que apareceu no celular e selecione o mesmo número na lista. O aparelho antigo perde o acesso quando a liberação é aprovada.

## WhatsApp

Em Mensagens, escolha uma recomendação por cliente ou filtre por carimbo recente, um carimbo faltando, prêmio disponível e 30 dias sem carimbo. O último carimbo vem do histórico de eventos, não da última vez que o cliente abriu o cartão. Você também pode criar modelos com campos como `{nome}`, `{loja}`, `{carimbos}`, `{total}`, `{premio}` e `{dias}`. Modelos personalizados ficam salvos neste navegador. Promoções aparecem somente para clientes que aceitaram ofertas. O botão abre o WhatsApp com o texto pronto; revise e toque em enviar.

## Equipe

O dono pode remover o acesso de atendentes. Convites por e-mail ficam desativados enquanto `CARIMBOU_SUPABASE_SECRET_KEY` e o envio de e-mail não estiverem configurados.

## Importante

Antes de usar com clientes reais, confirme a chave privada do servidor na publicação e teste cadastro, leitura da câmera, carimbo, entrega de prêmio e recuperação em um celular.
