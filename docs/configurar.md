# Configuração pendente

## Estado encontrado

- O app já tem `VITE_SUPABASE_URL`, `VITE_SUPABASE_PROJECT_ID` e `VITE_SUPABASE_PUBLISHABLE_KEY` no ambiente local. Os valores não são copiados para este documento.
- O cliente Supabase está configurado, mas os tipos do app ainda não contêm tabelas ou funções de negócio.
- A pasta `supabase/migrations/` não existia no início. A migração será versionada pelo Codex conforme o pedido do usuário e aplicada ao projeto Supabase já conectado, sem criar outro banco.
- Não há configuração de Stripe no ambiente. A cobrança deve ficar indisponível até as chaves de teste e o webhook serem configurados.
- Bun não está disponível nesta sessão. As dependências foram instaladas com pnpm apenas para verificações locais, sem manter um lockfile pnpm no repositório.

## Passos no Supabase

1. Confirme que o projeto selecionado no painel Supabase é o já conectado ao app. O schema `public` foi verificado como vazio antes da migração inicial.
2. Aplique as migrações versionadas em `supabase/migrations/` no projeto existente. A primeira migração só cria objetos novos e não remove dados.
3. Confirme que RLS está ativada e revise as políticas e funções antes de usar com lojas reais.
4. Configure o envio de e-mail de autenticação no Supabase e teste o código de entrada.
5. Configure backup diário e teste uma restauração antes de usar com clientes reais. Confirme no plano da hospedagem quais retenções estão incluídas.
6. Para cobrança, só na Etapa 4, configure chaves Stripe de teste e endpoint de webhook de teste como segredos do ambiente de servidor. Nunca use variáveis `VITE_` para segredos.
7. Gere os tipos Supabase com o CLI após aplicar as migrações e valide lint, tipos, testes e build com o gerenciador compatível com o projeto.

## Chaves Stripe

Ainda não configuradas. Até a Etapa 4, mantenha cobrança desativada e ofereça somente o teste grátis. Não mostre checkout como disponível e não marque assinatura como paga sem confirmação de webhook verificado.
