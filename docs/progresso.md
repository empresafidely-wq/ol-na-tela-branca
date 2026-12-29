# Progresso do Carimbou

## Situação

- Branch de trabalho: `codex/carimbou-completo`.
- Etapas concluídas: nenhuma.
- Etapa 1: página inicial, criação de loja, entrada por código e painel inicial implementados; revisão, QR imprimível e aplicação/validação da migration ainda pendentes.
- Etapas 2 a 4: ainda não implementadas.
- Pull request: ainda não criado.

## Feito nesta sessão

- Lida a especificação completa e copiados `carimbou-especificacao.md` e `referencia-visual.html` para `docs/`.
- Confirmada a stack existente: TanStack Start, React, TypeScript, Tailwind e Supabase.
- Confirmado que `.env` tem URL, project ID e chave publicável Supabase, sem copiar valores para documentos.
- Confirmado que os tipos Supabase não declaram tabelas ou funções de negócio e que não existe `supabase/migrations/`.
- Confirmado no painel que o Supabase já conectado não tem tabelas no schema `public`.
- O usuário pediu explicitamente que a implementação seja feita pelo Codex sem usar créditos do Lovable. A migração está sendo versionada localmente para esse Supabase existente.
- Criada a primeira migration aditiva com RLS e RPC autenticada para criar loja, programa e teste grátis de forma atômica. Removida a permissão de inserção direta de loja; ela ainda não foi aplicada ao Supabase.
- Substituída a tela de placeholder por uma página inicial e adicionadas as primeiras telas de criação, autenticação por código e painel. A impressão real do QR e as demais rotas ainda não existem; o painel sinaliza isso explicitamente.
- Adicionada personalização do prêmio, meta e cor no painel, com RPC transacional que cria uma versão nova do programa e mantém os ciclos abertos com suas regras anteriores.
- Bun não está disponível; instalei dependências com pnpm sem executar scripts de terceiros e sem manter um lockfile pnpm no repositório.
- Nesta parte: TypeScript passou; Vitest passou (1 arquivo, 1 teste); build de produção passou; ESLint passou nos arquivos alterados. O lint geral ainda falha por 105 ajustes de formatação em quatro arquivos existentes: `src/integrations/supabase/client.ts`, `previewAuthStorage.ts`, `types.ts` e `supabase/functions/_shared/cron-auth.ts`.

## Próxima sequência

1. Etapa 1: identidade, entrada por e-mail, criação de loja, personalização do cartão e QR do balcão, condicionadas ao esquema seguro existente.
2. Etapa 2: cadastro de clientes, carimbo, pedidos, ciclos e prêmio por funções transacionais do banco.
3. Etapa 3: sessões, recuperação, operação, mensagens, equipe e painel.
4. Etapa 4: página pública, planos e Stripe em modo de teste.
5. Ao final de cada etapa, registrar lint, tipos, testes e build. Criar commits separados e um único PR.

## Bloqueios conhecidos

- A migration e os fluxos de criação/login ainda precisam de revisão, testes e aplicação no Supabase existente; nenhuma alteração foi aplicada no banco e nenhum dado foi apagado.
- Ainda falta validar a migration no Supabase. Não rodei os testes obrigatórios da seção 17, que dependem dos fluxos completos e do banco; o único teste atual de app passou.
- O ambiente de terminal não tem credencial Git de escrita. A publicação do branch e a abertura do PR ainda dependem de autenticação GitHub para esta cópia local.
