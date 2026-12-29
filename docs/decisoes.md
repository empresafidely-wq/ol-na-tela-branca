# Decisões do projeto

## 2026-12-29

- Manter TanStack Start, React, TypeScript, Tailwind e o cliente Supabase já conectado.
- Usar português do Brasil e o visual da referência como direção: azul-marinho, laranja, fundo claro, cartões em destaque e controles confortáveis para toque. Não reutilizar a simulação, seus dados ou sua lógica.
- Não criar outro projeto Supabase nem incluir segredos no repositório.
- O usuário pediu para implementar pelo Codex, sem gastar créditos do Lovable. Essa instrução substitui o fluxo de banco indicado no `AGENTS.md`; as mudanças serão versionadas em `supabase/migrations/` e aplicadas somente ao Supabase já conectado.
- Não usar dados de demonstração no produto real. Até o esquema e as funções seguras existirem, os fluxos dependentes do banco devem mostrar indisponibilidade com instrução clara.
- Usar `America/Sao_Paulo` como fuso padrão, com datas persistidas em UTC.
- Fluxos públicos de cartão usam funções no servidor e cookies `HttpOnly`; sem `CARIMBOU_SUPABASE_SECRET_KEY` (ou a chave legada em hospedagens próprias), cadastro, recuperação e links pessoais ficam desativados em vez de expor tabelas de clientes.
- Mensagens abrem o WhatsApp com texto preenchido; o banco registra só que a janela foi aberta, nunca que a mensagem foi enviada.
- Recomendar mensagens por carimbos válidos (ignorando carimbos revertidos): agradecimento após visita, falta de um carimbo, prêmio disponível, boas-vindas e retorno após 30 dias sem carimbo. Promoções seguem o consentimento registrado.
- Modelos personalizados ficam no armazenamento local do navegador para dispensar uma migração de banco nesta etapa; a interface avisa que eles não sincronizam entre aparelhos.
- O service worker não guarda páginas de cliente nem respostas autenticadas em cache.

## Administração e cobrança

- A área administrativa é protegida no servidor pela tabela `platform_admins`; o primeiro administrador autorizado é `empresafidely@gmail.com`. Não há tela pública para alguém promover a própria conta.
- O teste padrão para novas lojas é de 7 dias. O administrador pode ajustar o padrão e o prazo de lojas em teste/expiradas.
- O plano inicial custa R$ 19,90 por mês. Cartão usa assinatura recorrente do Mercado Pago; Pix gera uma cobrança mensal avulsa com QR Code e copia e cola no painel, renovada mediante novo pagamento.
- Só o webhook assinado do Mercado Pago pode marcar uma cobrança como paga e ativar ou renovar o plano. Sem `MERCADOPAGO_ACCESS_TOKEN` e `MERCADOPAGO_WEBHOOK_SECRET`, cobrança fica desativada.
- O painel administrativo calcula recebimento do mês a partir de cobranças confirmadas pelo webhook; não estima receita multiplicando lojas ativas pelo preço.
- Dados administrativos de clientes são contados somente para as lojas ativas; o painel não lista nomes nem telefones de clientes.
