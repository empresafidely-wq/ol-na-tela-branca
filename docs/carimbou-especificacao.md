# Carimbou: especificação completa para o Codex

Você é um engenheiro full-stack sênior. Construa neste repositório o sistema descrito aqui. "Carimbou" é um nome provisório: deixe nome, logo e domínio em um único arquivo de configuração.

## 1. O que é

Um cartão fidelidade digital para pequenos negócios, começando por barbearias.

- O **dono** cria a loja, imprime um QR Code e carimba os clientes pelo próprio celular.
- O **cliente** lê o QR do balcão, informa nome e WhatsApp e recebe um cartão. Não instala app e não cria senha.
- Os carimbos ficam **no banco de dados**, ligados ao cadastro do cliente. O celular do cliente guarda somente o acesso para ver o cartão.

**Regra principal:** perder o celular, limpar o navegador ou nunca salvar o cartão jamais apaga carimbos.

## 2. Regras de trabalho

1. O repositório é sincronizado com o Lovable. Antes de codar, leia o projeto e identifique a stack (provavelmente TanStack Start, React, TypeScript, Tailwind e Supabase). Mantenha a stack, a estrutura e o gerenciador de pacotes.
2. Trabalhe em uma branch e abra um pull request por etapa. Não reescreva o histórico do Git.
3. Crie um `AGENTS.md` com convenções e comandos.
4. Nunca coloque segredos no código, em logs ou em variáveis `VITE_`. Crie um `.env.example` só com os nomes.
5. Interface em português do Brasil, pensada primeiro para celular. Fuso padrão: `America/Sao_Paulo`.
6. Não invente depoimentos, clientes, números ou resultados.
7. Se existir `docs/referencia-visual.html`, use-o como referência de estilo e de fluxo. Ele é uma simulação: não copie sua lógica nem seus dados.
8. Se algo aqui for impossível na stack atual, explique e proponha uma alternativa antes de mudar o comportamento.

## 3. Quem usa e o que pode fazer

| Ação | Dono | Atendente | Cliente |
|---|---|---|---|
| Ver o próprio cartão | - | - | Sim |
| Pedir carimbo | - | - | Sim |
| Buscar cliente e carimbar | Sim | Sim | Não |
| Aprovar pedido de carimbo | Sim | Sim | Não |
| Entregar prêmio | Sim | Sim | Não |
| Desfazer o próprio último registro (até 10 min) | Sim | Sim | Não |
| Estornar registros antigos | Sim | Não | Não |
| Liberar cartão em outro celular | Sim | Sim | Não |
| Trocar o telefone de um cliente | Sim | Não | Não |
| Excluir cliente, editar cartão, equipe e assinatura | Sim | Não | Não |

Toda permissão é conferida no servidor, não só escondida na tela.

## 4. Os dois QR Codes

| | QR do balcão | QR do cartão |
|---|---|---|
| Quantos existem | Um por loja, igual para todos | Um por cliente |
| Quem lê | O cliente, com a câmera do celular | O atendente, no painel |
| O que contém | Endereço público `/c/{loja}` | Endereço `/q/{codigo}`, com código aleatório |
| O que faz | Abre o cadastro ou o cartão | Identifica o cliente no painel |

- Ler o QR do balcão **nunca** gera carimbo sozinho.
- O código do QR do cartão **não dá acesso** ao cartão. Quem não for da equipe e abrir `/q/{codigo}` vê só: "Mostre este código no balcão da loja."
- Nenhum QR ou endereço contém nome, telefone ou outro dado pessoal.

## 5. Fluxos do cliente

### 5.1 Primeira vez
1. Aponta a câmera para o QR do balcão e abre `/c/{loja}`.
2. Vê o nome da loja, o prêmio e quantos carimbos precisa.
3. Dois botões claros: **"Criar meu cartão"** e **"Já tenho cartão"**.
4. Em "Criar meu cartão", informa nome e WhatsApp.
5. Marca o aceite da política (obrigatório). O aceite de promoções é separado, opcional e começa desmarcado.
6. Confirma o número: "Seu WhatsApp é (11) 95550-0100?", com "Sim, criar" e "Corrigir".
7. O cartão aparece com 0 carimbos e o botão **"Pedir carimbo"**.
8. Vê "Guarde seu cartão", com duas opções:
   - **Colocar na tela inicial:** use o convite do navegador quando existir. No iPhone, mostre o passo a passo ilustrado (Compartilhar, Adicionar à Tela de Início).
   - **Guardar no WhatsApp:** abre o WhatsApp com o link pessoal pronto para enviar.
9. O cliente novo aparece no painel do dono sem recarregar a página.

### 5.2 Quando volta
1. Lê o mesmo QR do balcão.
2. Com acesso válido no celular, o cartão abre direto, sem formulário.
3. Sem acesso válido, vê "Criar meu cartão" e "Já tenho cartão".

### 5.3 Pedir carimbo
1. O cliente toca em "Pedir carimbo".
2. O pedido aparece no painel da loja com nome, hora e saldo atual.
3. O atendente toca em **"Aprovar"** ou **"Recusar"**.
4. O cartão do cliente atualiza sozinho.
- Um pedido pendente por cartão. Vence em 10 minutos.
- Os limites de carimbo valem também aqui. Se já carimbou hoje, avise antes de criar o pedido.

### 5.4 Recuperar o cartão no balcão
1. No celular novo, lê o QR do balcão e toca em **"Já tenho cartão"**.
2. Digita o WhatsApp. A resposta é sempre a mesma, exista ou não o cadastro: "Pedido enviado. Confirme com o atendente."
3. A tela do cliente mostra um **número de 2 dígitos**.
4. Se houver cadastro, o painel mostra: "Pedro quer abrir o cartão em outro celular", com três números para escolher.
5. O atendente confere a pessoa, pergunta o número da tela e toca no correto. Isso garante que está liberando o celular certo, e não um pedido feito por outra pessoa.
6. O cartão abre no celular novo com todos os carimbos.
7. Todos os acessos antigos e o link pessoal antigo param de funcionar na hora.
- O pedido vence em 5 minutos. Número errado cancela o pedido.
- Só o aparelho que fez o pedido recebe o acesso.
- No máximo 3 pedidos por telefone por hora, além do limite por IP.

### 5.5 Recuperar de casa
1. Se ainda tem o link pessoal no WhatsApp, basta abrir.
2. Se não tem, fala com a loja. O atendente abre o cadastro e toca em **"Enviar novo link"**.
3. O sistema cria um link novo, cancela o anterior e abre o WhatsApp **no número já cadastrado**, com o texto pronto. O atendente toca em enviar.

### 5.6 Trocou de número
O dono confere quem é, usa "Trocar telefone" e depois libera o cartão ou envia o novo link. Se o número novo já tiver cadastro na loja, bloqueie e explique. Registre número antigo, número novo, autor e hora na auditoria.

### 5.7 Sem celular
O atendente busca pelo nome ou telefone e carimba normalmente. **O cliente nunca precisa do celular para ganhar carimbo.**

## 6. Como o celular é reconhecido

- Ao criar ou recuperar o cartão, o servidor cria uma sessão e grava um cookie `HttpOnly`, `Secure`, `SameSite=Lax`, válido por até 400 dias e renovado a cada visita.
- Cada loja tem sua própria sessão. O mesmo celular pode ter cartões de várias lojas.
- Guarde no banco somente o hash dos tokens de sessão e do link pessoal.
- O link pessoal tem token longo e aleatório. Ao abrir, o servidor cria a sessão e redireciona para um endereço sem o token. Use `Referrer-Policy: no-referrer` e não registre o token em logs.
- No iPhone, o ícone da tela inicial pode não compartilhar o acesso com o Safari. Trate isso: o ícone precisa abrir o cartão ou cair na recuperação, nunca em erro ou em cadastro duplicado. Teste em aparelho real.
- Perder a sessão nunca altera carimbos, prêmios ou histórico.

## 7. Fluxo do dono: do Instagram ao painel

O link da bio abre `/criar` direto e precisa funcionar no navegador interno do Instagram. Uma pergunta principal por tela, barra de progresso e prévia do cartão mudando ao vivo.

1. Nome do negócio.
2. Tipo de negócio, cor e logo (opcional).
3. Prêmio e número de carimbos (5, 8 ou 10), com sugestões por tipo.
4. "Seu cartão ficou pronto", com a prévia final e o botão "Ativar meu cartão".
5. Nome, e-mail, WhatsApp e aceite dos termos. Entrada por código enviado ao e-mail, sem senha.
6. Escolha do plano. Antes da Etapa 4, só o teste grátis, sem cobrança.
7. Painel com três primeiros passos: imprimir o QR, cadastrar um cliente de teste e dar o primeiro carimbo.

- Salve o rascunho a cada passo e continue de onde a pessoa parou. Apague rascunhos abandonados em 7 dias.
- Guarde `utm_source`, `utm_medium`, `utm_campaign` e `utm_content` no cadastro da loja.
- Quem já tem conta vê "Entrar".

## 8. Painel da loja

Site instalável como PWA, com navegação inferior no celular e lateral no computador.

### Início
- Pedidos esperando resposta, sempre no topo: carimbos e liberações de celular.
- Visitas de hoje, clientes, sumidos e prêmios entregues.
- Últimas visitas e gráfico dos últimos 7 dias.

### Carimbar (o botão mais visível do painel)
Três caminhos, todos com o mesmo resultado:
1. **Câmera:** lê o QR do cartão pelo navegador. Peça permissão só ao tocar. Se for negada, explique como liberar e ofereça a busca.
2. **Busca:** por nome ou parte do telefone.
3. **Pedido do cliente:** aprovar ou recusar.

Depois mostra nome, saldo, última visita e **"Dar 1 carimbo"**. Se o cliente ainda não tem cadastro, permita criar no balcão com nome e WhatsApp, após o cliente concordar com a política.

### Clientes
- Busca e filtros: todos, sumidos, falta 1 carimbo, prêmio liberado.
- Ficha: saldo, histórico, prêmios, aceite de promoções, "Enviar novo link", "Trocar telefone" e "Excluir".
- Botão "Chamar no WhatsApp".

### QR do balcão
Cartaz pronto para imprimir em A5 e A4, com nome da loja, prêmio, QR e instrução curta. Baixar em PDF e PNG. O QR precisa ser lido a 1 metro quando impresso em A5.

### Mensagens
- Modelos: sentimos sua falta, falta 1 carimbo, prêmio esperando e promoção.
- `{nome}` vira o primeiro nome do cliente.
- O dono toca em um cliente, o WhatsApp abre com o texto pronto e **ele mesmo envia**. Não há disparo automático.
- Promoções só para quem aceitou. Marque a mensagem como "aberta no WhatsApp", nunca como "enviada" ou "entregue".

### Meu cartão
Nome, logo, cor, prêmio e número de carimbos, com prévia. Garanta contraste legível em qualquer cor.

### Equipe
Convidar atendente por e-mail, ver último acesso e remover. Quem é removido perde o acesso imediatamente.

### Configurações
Intervalo entre carimbos, máximo por dia, dias para considerar sumido, dados da loja e assinatura.

## 9. Regras de negócio

1. **Limite padrão:** 1 carimbo por dia e no mínimo 4 horas entre carimbos. Configurável pelo dono.
2. **Dia** segue o fuso da loja, não o do servidor.
3. **Cartão completo:** não aceita novos carimbos até a entrega do prêmio.
4. **Entrega do prêmio:** o atendente confere o nome e confirma. Só então o ciclo fecha e outro começa em 0.
5. **Mudança de regras:** cartões em andamento mantêm o prêmio e o número de carimbos do início do ciclo. A regra nova vale no próximo ciclo. Avise o dono disso ao salvar.
6. **Toque duplo ou duas pessoas ao mesmo tempo:** gera só um carimbo.
7. **Desfazer e estornar** criam um novo evento. O histórico nunca é apagado em silêncio.
8. **Sumido:** 30 dias sem visita, configurável.
9. **Telefone único por loja.** Normalize para o padrão internacional (`+55` e DDD) antes de comparar.
10. **Cadastro com telefone repetido:** não crie outro cartão nem mostre dados do existente. Leve para "Já tenho cartão".
11. O mesmo telefone pode ter cartões em lojas diferentes, sem que uma loja saiba da outra.
12. O saldo mostrado precisa sempre bater com a soma dos eventos do ciclo.

## 10. Banco de dados

Crie migrations com chaves estrangeiras, índices e restrições. Datas em UTC.

| Tabela | Conteúdo principal |
|---|---|
| `stores` | nome, slug único, tipo, logo, cor, fuso, configurações, origem (utm) |
| `store_drafts` | respostas parciais de `/criar`, validade |
| `store_members` | loja, usuário, papel (`owner` ou `staff`), situação |
| `programs` | loja, prêmio, número de carimbos, versão, ativo |
| `customers` | loja, nome, telefone normalizado, último acesso. Único: loja + telefone |
| `cards` | loja, cliente, código do QR, situação |
| `card_cycles` | cartão, prêmio e meta copiados do programa, saldo, início, conclusão. Um ciclo aberto por cartão |
| `stamp_events` | ciclo, tipo (carimbo ou estorno), quantidade, origem (câmera, busca, pedido), autor, chave de idempotência única, data |
| `stamp_requests` | cartão, situação, validade, quem respondeu |
| `redemptions` | ciclo, prêmio, quem entregou, data |
| `customer_sessions` | cliente, hash do token, aparelho resumido, validade, revogação |
| `personal_links` | cliente, hash do token, criação, revogação |
| `recovery_requests` | loja, cliente, número de conferência, sessão pendente, situação, validade |
| `consents` | cliente, tipo, versão do texto, aceite ou retirada, data |
| `message_logs` | cliente, modelo, autor, data em que o WhatsApp foi aberto |
| `subscriptions` | loja, plano, situação, identificadores do Stripe, validade |
| `billing_events` | identificador único do evento do Stripe, processamento |
| `audit_logs` | loja, autor, ação, alvo, detalhes, data |

- Carimbar, estornar e entregar prêmio são **funções transacionais no banco**, com bloqueio do ciclo e conferência de limite, permissão e idempotência.
- Atualização ao vivo por realtime, com consulta periódica como reserva se a conexão cair.

## 11. Endereços

| Endereço | Uso |
|---|---|
| `/` | Página inicial |
| `/criar` | Criação do cartão pelo dono |
| `/entrar` | Entrada da equipe |
| `/painel/...` | Painel, somente com login |
| `/c/{loja}` | Entrada do cliente pelo QR do balcão |
| `/cartao/{loja}` | Cartão do cliente, somente com sessão |
| `/acesso/{token}` | Abre o link pessoal e redireciona |
| `/q/{codigo}` | QR do cartão, lido pela equipe |
| `/privacidade`, `/termos` | Textos em rascunho para revisão jurídica |

## 12. Segurança e LGPD

- RLS ativa em todas as tabelas. Uma loja nunca lê nem altera dados de outra.
- O cliente final não tem login no Supabase. Tudo dele passa pelo servidor, que confere a sessão. O papel `anon` não lê tabelas de clientes.
- A chave de serviço existe somente no servidor.
- Tokens com pelo menos 128 bits de aleatoriedade.
- Validação de toda entrada no servidor, proteção contra CSRF e limite de tentativas em cadastro, recuperação, login e pedido de carimbo.
- Logo: aceite só PNG, JPG ou WebP, até 2 MB, conferindo o conteúdo real do arquivo.
- Mostre à equipe só os dados necessários. Não coloque telefone em logs.
- O cliente pode retirar o aceite de promoções no próprio cartão e pedir a exclusão. Ao excluir, apague nome e telefone, encerre os acessos e mantenha os números da loja sem identificação.
- Documente backup diário, prazo de retenção e como testar a restauração. Avise se o plano atual da hospedagem não incluir backup.

## 13. Visual

- Identidade original: azul-escuro `#14255c`, laranja `#ff5c26` e fundo branco. Não copie nome, mascote, textos, ilustrações ou layout de concorrentes.
- Aparência profissional e ilustrada, com cenas simples do tipo de negócio, como cadeira e poste de barbeiro.
- O cartão é o destaque: carimbos grandes, prêmio sempre visível e animação curta quando um carimbo entra.
- Letras grandes, frases curtas e botões de no mínimo 44 px. Uma ação principal por tela.
- Estados de carregando, vazio, erro, sem internet e sucesso em todas as telas.
- Siga WCAG AA e respeite a opção de reduzir movimento.
- Mensagens de erro dizem o que fazer. Exemplo: "Pedro já ganhou o carimbo de hoje. O próximo libera amanhã."

### Página inicial
Promessa clara, demonstração do cartão, como funciona em 3 passos, exemplos por tipo de negócio, planos, dúvidas frequentes e botão "Criar meu cartão".

## 14. Planos e pagamento (somente na Etapa 4)

- Preços, limites e dias de teste ficam no banco. Valores iniciais de exemplo, a confirmar comigo: Base R$ 49,90 por mês (150 clientes) e Pro R$ 79,90 por mês (1.500 clientes), com 7 dias grátis no Base.
- Stripe Checkout em **modo de teste**, com assinatura no cartão. Antes de oferecer Pix recorrente, confirme na documentação atual se está disponível para a conta.
- Nunca receba nem guarde dados de cartão de crédito.
- Libere o plano somente por webhook com assinatura verificada. Trate eventos repetidos e fora de ordem.
- Mostre antes de pagar: valor, data da primeira cobrança, renovação e como cancelar.
- Cancelamento pelo próprio painel.
- Pagamento atrasado: avise e dê 5 dias. Depois, bloqueie novos cadastros, mas mantenha cartões, carimbos e prêmios funcionando.

## 15. Fora desta versão

Não construa agora, só deixe a estrutura preparada e documente em `docs/proximas-versoes.md`:
- Google Wallet e Apple Wallet
- Notificações no celular
- WhatsApp oficial e mensagens automáticas
- NFC, cashback, pontos, assinatura do cliente e indicação
- Aplicativos nas lojas

Não mostre botões dessas funções no sistema.

## 16. Etapas

**Etapa 1: base e dono.** Banco, segurança, `/criar`, login, "Meu cartão" e QR do balcão.

**Etapa 2: cliente e carimbo.** Cadastro, cartão, câmera, busca, pedido de carimbo, prêmio, desfazer e estorno.

**Etapa 3: acesso e operação.** Recuperação com número de conferência, link pessoal, troca de telefone, tela inicial, clientes, mensagens, equipe e números do Início.

**Etapa 4: venda.** Página inicial, planos, Stripe em modo de teste, revisão de segurança e preparo para publicar.

Ao terminar a Etapa 3, o sistema precisa estar pronto para testar em 1 a 3 lojas reais.

## 17. Testes obrigatórios

Automatize o que for possível e liste o que precisa de aparelho real.

1. Dono cria a loja, cliente se cadastra, recebe 5 carimbos em dias diferentes, ganha o prêmio e começa novo ciclo.
2. Dois toques rápidos e dois atendentes ao mesmo tempo geram 1 carimbo.
3. Limite por dia perto da meia-noite, no fuso da loja.
4. Cliente limpa o navegador e recupera o cartão com o mesmo saldo.
5. Recuperação com número errado, vencida ou feita por outro aparelho não libera acesso.
6. Após recuperar, o celular antigo e o link antigo não abrem mais o cartão.
7. Cadastro com telefone repetido, escrito em formatos diferentes, não cria outro cartão.
8. Ler ou fotografar o QR do balcão e o QR do cartão não gera carimbo nem abre cartão alheio.
9. Dono da loja A não acessa nada da loja B, nem alterando endereços ou chamadas.
10. Atendente não consegue executar ações exclusivas do dono.
11. Mudança de prêmio não altera ciclos em andamento.
12. Câmera negada, internet lenta e internet caindo no meio do carimbo, sem perder nem duplicar.
13. Rascunho de `/criar` retomado no navegador do Instagram.
14. Na Etapa 4: webhook repetido, pagamento recusado, cancelamento e atraso.
15. Aparelhos reais: iPhone com Safari e ícone na tela inicial, Android com Chrome e navegador do Instagram.

Rode lint, checagem de tipos, testes e build antes de cada pull request.

## 18. Entregas

- Código funcionando e migrations.
- Dados fictícios de uma barbearia, só para o ambiente de teste.
- `README.md` com instalação, variáveis, migrations e publicação.
- `docs/guia-do-dono.md`, em linguagem simples, com como imprimir o QR, carimbar, entregar prêmio e recuperar cartão.
- `docs/configurar.md`, com o passo a passo para uma pessoa leiga: domínio, envio de e-mails de login, backup e Stripe.

## 19. Como começar

1. Leia o repositório inteiro e este arquivo.
2. Mostre um plano curto da Etapa 1, com dúvidas que realmente impeçam o trabalho.
3. Implemente **somente a Etapa 1**.
4. No final, diga em linguagem simples: o que ficou pronto, o que foi testado, o que falhou ou não pôde ser testado, o que eu preciso configurar e como testar no celular.
5. Espere minha aprovação antes da próxima etapa.

Não diga que algo funciona sem ter testado.
