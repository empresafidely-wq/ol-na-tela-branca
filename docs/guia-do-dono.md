# Guia rápido do dono

## Entrar

Abra `/entrar`, informe seu e-mail e use o código recebido. Se o e-mail não chegar, confira o spam e a configuração de Auth no Supabase.

## Acompanhar a loja

No painel, veja clientes, visitas recentes, pedidos de carimbo e pedidos de recuperação. O painel atualiza por Realtime e consulta de novo a cada 20 segundos como reserva.

## Carimbar

Use a busca pelo nome no Início e toque em **Dar 1**. O banco verifica o limite diário e o intervalo mínimo e evita registrar duas vezes a mesma solicitação. A câmera ainda não está disponível.

## Pedidos de clientes

- **Carimbo:** confira o cliente e aprove ou recuse.
- **Recuperação:** peça o número que apareceu no celular e selecione o mesmo número na lista. O aparelho antigo perde o acesso quando a liberação é aprovada.

## WhatsApp

Em Mensagens, escolha um modelo. Promoções aparecem somente para quem aceitou recebê-las. O sistema abre o WhatsApp com o texto pronto e registra que a janela foi aberta; você ainda precisa revisar e enviar por conta própria.

## Equipe

O dono pode remover o acesso de atendentes. Convites por e-mail ficam desativados enquanto `CARIMBOU_SUPABASE_SECRET_KEY` e o envio de e-mail não estiverem configurados.

## Importante

Antes de usar com clientes reais, aplique as migrations no Supabase existente, configure a chave privada do servidor e teste cadastro, carimbo, entrega de prêmio e recuperação. O QR para imprimir e o pagamento Stripe ainda não estão ativos.
