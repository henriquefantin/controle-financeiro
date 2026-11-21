# Controle Financeiro Pessoal & Familiar

Sistema full-stack de gestão financeira pessoal com espaço familiar opcional, projetado para substituir planilhas complexas por uma aplicação escalável com suporte a múltiplas contas, motor de parcelamentos, controle de faturas de cartão de crédito, rateio/reembolso de terceiros e projeção de fluxo de caixa.

## Sobre o Projeto

Este projeto nasceu de uma necessidade real: migrar uma planilha anual de controle financeiro — que já lidava com parcelamentos longos, múltiplos cartões, contas divididas e compras feitas para terceiros — para uma aplicação web moderna, segura e à prova de inconsistências.

Mais do que um CRUD de receitas e despesas, a arquitetura foi desenhada com rigor de engenharia para resolver problemas clássicos de sistemas financeiros, como **precisão monetária**, **prevenção de dupla contagem em faturas**, **atomicidade em parcelamentos**, **separação entre valor bruto de fatura e custo líquido real** e **expansibilidade do uso individual para o familiar sob demanda**.

## Principais Funcionalidades

* **Uso Individual com Espaço Familiar Opcional (`Household` & `HouseholdInvite`):** Todo usuário começa com controle totalmente independente das próprias contas, categorias, lançamentos e orçamentos. Opcionalmente, pode criar um espaço familiar e convidar outros membros via código/link temporário (no cadastro ou já tendo conta ativa), liberando a visualização dos demais membros e preparando o terreno para o futuro **Dashboard Familiar Consolidado**.

* **Rateio e Reembolso de Terceiros (`Splits`):** Distinção clara entre o total a pagar na fatura do banco, valores reembolsáveis por terceiros (parentes/cônjuge) e o gasto líquido efetivo.

* **Classificação por Natureza de Custo:** Organização das despesas em **Fixas** (financiamento, condomínio, seguros), **Variáveis** (mercado, gasolina, farmácia), **Assinaturas** (streamings, academia, IA) e **Sazonais** (IPTU, IPVA, licenciamento).

* **Taxonomia em 3 Níveis:** Separação padronizada em **Categoria → Subcategoria → Estabelecimento** (ex.: *Alimentação → Marmita → Bom Paladar*), eliminando duplicidades de digitação e permitindo preenchimento automático da categoria a partir do estabelecimento.

* **Motor de Parcelamentos (`X/Y`):** Lançamento único que gera automaticamente todas as parcelas futuras de forma atômica, alocando cada uma na fatura correspondente.

* **Gestão Inteligente de Cartões e Faturas:** Cálculo automático da fatura de destino com base no dia de fechamento (`closingDay`) de cada cartão.

* **Recorrências com Alerta de Cancelamento:** Geração idempotente de despesas fixas e assinaturas mensais, incluindo lembretes programados para cancelamento de serviços temporários.

* **Orçamento Mensal (Previsto × Realizado):** Acompanhamento de tetos mensais por categoria ou subcategoria (ex.: orçamento consolidado de Alimentação somando Mercado, Marmita e Lanche).

* **Projeção de Fluxo de Caixa:** Previsão dos próximos 6 meses combinando parcelas já assumidas e despesas recorrentes ativas.

## Arquitetura e Stack Tecnológica

A escolha da stack priorizou **integridade transacional (ACID)**, **tipagem ponta a ponta** e **alta performance em consultas analíticas** para dashboards.

| Camada | Tecnologias | Justificativa Arquitetural | 
| ----- | ----- | ----- | 
| **Front-end** | React, Vite, TypeScript, Tailwind CSS, TanStack Query, React Hook Form, Zod, Recharts | SPA rápida, cache inteligente de requisições, validação rigorosa de formulários e visualizações interativas. | 
| **Back-end** | Node.js, TypeScript, **Fastify + Zod** (`fastify-type-provider-zod`), Prisma ORM, JWT (Access + Refresh Token) | API REST modular de alta performance com validação nativa de schemas nas rotas, tipagem automática, suporte a documentação OpenAPI/Swagger e autenticação segura via cookies `httpOnly`. | 
| **Banco de Dados** | PostgreSQL (Neon / Supabase) | Banco relacional com garantia ACID (essencial para criação atômica de parcelas) e agregações SQL nativas (`SUM`, `GROUP BY`). | 
| **Deploy / Infra** | Vercel (Front-end) + Render/Railway (Back-end) | Front-end em edge network com deploy contínuo; back-end em ambiente persistente compatível com rotinas agendadas (cron jobs). | 

## Regras de Negócio & Decisões de Engenharia

Para garantir integridade contábil e evitar bugs comuns em aplicações financeiras, o sistema adota **7 Regras de Ouro**:

1. **Precisão Monetária (Centavos em Inteiro):** Nenhum valor financeiro usa `FLOAT`. Todos os valores são armazenados em centavos (`Int`, ex.: `13575` para `R$ 135,75`) e formatados apenas na interface. Em parcelamentos com resto na divisão (`total % n`), o centavo excedente é alocado de forma determinística na primeira parcela.

2. **Prevenção de Dupla Contagem no Cartão:** Compras no crédito são contabilizadas como `EXPENSE` (regime de competência). O pagamento da fatura ao banco é registrado como `INVOICE_PAYMENT`, debitando a conta corrente sem jamais ser somado novamente aos gráficos de despesas por categoria.

3. **Alocação por Data de Corte (`closingDay`):** Compras realizadas após o dia de fechamento do cartão são vinculadas automaticamente à fatura do ciclo seguinte, garantindo conciliação exata com o aplicativo do banco.

4. **Atomicidade e Idempotência:**

   * A criação de um parcelamento (`InstallmentGroup` + `N` transações + `Splits` + faturas futuras) ocorre dentro de uma única transação do banco (`prisma.$transaction`).

   * A geração de contas recorrentes mensais é idempotente, impedindo duplicatas caso seja acionada mais de uma vez no mesmo mês.

5. **Visão Dupla (Fluxo de Caixa × Custo Efetivo):**

   * *Fatura Bruta:* soma integral dos lançamentos da fatura (o que sai do caixa para o banco).

   * *Custo Líquido Real:* valor do lançamento descontado de eventuais `TransactionSplit` reembolsáveis por terceiros, refletindo o hábito de consumo real nos dashboards e orçamentos.

6. **Preservação Histórica (Soft Delete / Edição Não Destrutiva):** Contas, categorias e estabelecimentos utilizam arquivamento (`isArchived`) em vez de exclusão física. Reajustes em contas recorrentes ou parcelas afetam apenas lançamentos futuros (`PENDING`), mantendo meses anteriores intactos.

7. **Isolamento Individual com Compartilhamento Familiar Opcional (`User`-first):** Todos os registros financeiros pertencem ao `User`, tornando o `Household` totalmente opcional (`householdId` anulável). Isso permite que qualquer pessoa utilize o app sozinha e possa ingressar ou sair de um espaço familiar futuramente sem migração de dados. Dentro de um `Household`, a visualização de outros membros (`?scope=<memberId>`) é **somente leitura**, mantendo criação, edição e quitação restritas ao titular do registro.

## Modelagem de Dados (DER)

```
erDiagram
    HOUSEHOLD |o--o{ USER : "agrupa opcionalmente"
    HOUSEHOLD ||--o{ HOUSEHOLD_INVITE : "gera convites"

    USER ||--o{ ACCOUNT : "possui"
    USER ||--o{ CATEGORY : "configura"
    USER ||--o{ MERCHANT : "cadastra"
    USER ||--o{ BUDGET : "define"
    USER ||--o{ INSTALLMENT_GROUP : "gera"
    USER ||--o{ RECURRING_RULE : "agenda"
    USER ||--o{ TRANSACTION : "registra"

    CATEGORY ||--o{ SUBCATEGORY : "subdivide-se em"
    ACCOUNT ||--o{ CREDIT_CARD_INVOICE : "fecha em"
    ACCOUNT ||--o{ TRANSACTION : "movimenta"
    CREDIT_CARD_INVOICE ||--o{ TRANSACTION : "agrupa"

    CATEGORY ||--o{ TRANSACTION : "classifica"
    SUBCATEGORY ||--o{ TRANSACTION : "detalha"
    MERCHANT ||--o{ TRANSACTION : "origem ou destino"
    INSTALLMENT_GROUP ||--o{ TRANSACTION : "origina parcelas"
    RECURRING_RULE ||--o{ TRANSACTION : "gera recorrencias"

    TRANSACTION ||--o{ TRANSACTION_SPLIT : "possui rateio ou reembolso"

```

## Fluxograma de Lançamentos

```
flowchart TD
    A[Usuário preenche novo lançamento] --> B{Tipo de Lançamento?}

    B -->|Receita / Salário| C[Grava TRANSACTION tipo INCOME]
    C --> D[Atualiza Saldo da Conta Bancária]

    B -->|Pagamento de Fatura| E[Grava TRANSACTION tipo INVOICE_PAYMENT]
    E --> F[Debita Conta Bancária e marca Fatura como PAID]
    F --> G[Ignorado nos gráficos de Despesa para evitar dupla contagem]

    B -->|Despesa| H{Forma de Pagamento?}
    H -->|Débito / Pix / Dinheiro| I[Define dueDate = transactionDate ou vencimento]
    H -->|Cartão de Crédito| J[Calcula Fatura pelo closingDay do cartão]

    I --> K{É parcelado?}
    J --> K

    K -->|Não| L[Cria 1 TRANSACTION]
    K -->|Sim - N parcelas| M[Cria INSTALLMENT_GROUP + N TRANSACTIONS em transação atômica]

    L --> N{Envolve Rateio ou Terceiro?}
    M --> N

    N -->|Sim| O[Cria TRANSACTION_SPLIT vinculado às parcelas/transação]
    N -->|Não| P[100% atribuído ao titular]

    O --> Q[Recalcula Dashboard: Fatura Bruta vs. Custo Líquido + Orçamento]
    P --> Q

```

## Estrutura do Repositório

O projeto segue uma organização em **monorepo**, separando claramente as responsabilidades de interface, API e documentação técnica:

```
controle-financeiro/
├── apps/
│   ├── web/                  # Front-end (React + Vite + TypeScript + Tailwind)
│   │   └── src/
│   │       ├── components/   # Componentes de UI reutilizáveis (botões, modais, gráficos)
│   │       ├── features/     # Módulos por domínio (transactions, invoices, budgets, households, auth)
│   │       ├── hooks/        # Hooks customizados e integração com TanStack Query
│   │       └── lib/          # Formatadores (centavos -> BRL), datas e cliente HTTP
│   └── api/                  # Back-end (Node.js + TypeScript + Fastify + Zod + Prisma)
│       ├── prisma/           # schema.prisma, migrations e seed.ts
│       └── src/
│           ├── modules/      # Rotas (plugins Fastify), schemas Zod, services e repositories por domínio
│           ├── shared/       # Hooks de auth/permissão, tratamento global de erros e utilitários
│           └── jobs/         # Rotinas agendadas (geração de recorrentes e alertas)
└── docs/                     # Diagramas arquiteturais e documentação de requisitos

```

## Principais Endpoints da API

> **Escopo de Visualização (`?scope=`):** Os endpoints de consulta (`transactions`, `invoices`, `budgets`, `dashboard`) utilizam `?scope=me` por padrão. Usuários vinculados a um `Household` podem enviar `?scope=<memberId>` para visualizar (em modo somente leitura) os dados de outro membro — e, no futuro, `?scope=household` para a visão consolidada da família.

| Módulo | Método | Rota | Descrição | 
| ----- | ----- | ----- | ----- | 
| **Auth** | `POST` | `/auth/register` | Cria conta individual (`householdId = null`) ou já vinculada via `inviteCode` opcional | 
| **Auth** | `POST` | `/auth/login` | Autentica e retorna Access Token + Refresh Token (`httpOnly`) | 
| **Família** | `POST` | `/households` | Cria um espaço familiar opcional vinculando o usuário atual como `OWNER` | 
| **Família** | `POST` | `/households/invites` | Gera convite temporário (`code` + expiração) para outro membro ingressar | 
| **Família** | `POST` | `/households/invites/:code/accept` | Vincula uma conta individual já existente ao espaço familiar do convite | 
| **Família** | `GET` | `/households/members` | Lista membros do espaço familiar para alternância de visualização | 
| **Cadastros** | `GET / POST` | `/accounts`, `/categories`, `/merchants` | Gerenciamento individual de contas, taxonomia e estabelecimentos | 
| **Lançamentos** | `GET / POST` | `/transactions` | Listagem filtrada (`scope`, mês, categoria, status) e criação única ou parcelada | 
| **Lançamentos** | `PATCH` | `/transactions/:id/pay` | Quita uma transação pendente definindo `paidAt` | 
| **Rateios** | `PATCH` | `/splits/:id/receive` | Marca reembolso de terceiro como recebido | 
| **Faturas** | `GET` | `/accounts/:id/invoices` | Retorna fatura detalhada (Bruto, Reembolsos e Líquido) | 
| **Faturas** | `POST` | `/invoices/:id/pay` | Registra `INVOICE_PAYMENT` e quita a fatura | 
| **Recorrências** | `POST` | `/recurring-rules/generate` | Gera contas fixas/assinaturas do mês de forma idempotente | 
| **Orçamentos** | `GET / PUT` | `/budgets` | Consulta e define tetos mensais (Previsto × Realizado) | 
| **Dashboard** | `GET` | `/dashboard/summary` | KPIs mensais consolidados e breakdown por categoria | 
| **Dashboard** | `GET` | `/dashboard/forecast` | Projeção de compromissos financeiros para os próximos 6 meses | 

## Como Executar Localmente

### Pré-requisitos

* **Node.js** `>= 20.x`

* **PostgreSQL** `>= 15.x` (local, Docker ou instância gratuita no Neon/Supabase)

* Gerenciador de pacotes (`npm` ou `pnpm`)

### 1. Clone o repositório

```
git clone https://github.com/seu-usuario/controle-financeiro.git
cd controle-financeiro

```

### 2. Configure o Back-end (`apps/api`)

```
cd apps/api
npm install
cp .env.example .env

```

Preencha as variáveis no arquivo `.env`:

```
DATABASE_URL="postgresql://usuario:senha@localhost:5432/controle_financeiro?schema=public"
JWT_ACCESS_SECRET="sua-chave-secreta-access"
JWT_REFRESH_SECRET="sua-chave-secreta-refresh"
PORT=3333

```

Execute as migrations, popule os dados iniciais e inicie o servidor:

```
npx prisma migrate dev
npx prisma db seed
npm run dev

```

### 3. Configure o Front-end (`apps/web`)

Em outro terminal:

```
cd apps/web
npm install
cp .env.example .env

```

Defina a URL da API no `.env`:

```
VITE_API_URL="http://localhost:3333"

```

Inicie a aplicação:

```
npm run dev

```

## Roadmap de Desenvolvimento

### Fase 1 — MVP Funcional (Uso Individual Diário)

* \[ \] Setup do monorepo (`apps/web` + `apps/api`) com TypeScript, Fastify + Zod e Prisma

* \[ \] Autenticação JWT (cadastro individual com seed automático de categorias padrão)

* \[ \] CRUD e arquivamento de Contas, Categorias, Subcategorias e Estabelecimentos por usuário

* \[ \] Lançamento de Receitas e Despesas simples com controle de status (`PENDING` / `PAID`)

### Fase 2 — Motor Financeiro & Espaço Familiar Opcional

* \[ \] Motor atômico de parcelamentos (`InstallmentGroup`)

* \[ \] Alocação automática de faturas por `closingDay` e pagamento sem dupla contagem

* \[ \] Despesas recorrentes/assinaturas com geração idempotente e alerta de cancelamento

* \[ \] Rateio e controle de reembolsos de terceiros (`TransactionSplit`)

* \[ \] Criação opcional de `Household`, convites (`HouseholdInvite`) e visualização somente leitura de membros (`?scope=<memberId>`)

### Fase 3 — Dashboards, Consolidação Familiar & Portfólio

* \[ \] Painel de Orçamento Mensal (Previsto × Realizado)

* \[ \] Projeção financeira para os próximos 6 meses

* \[ \] Dashboard Familiar Consolidado (`?scope=household`) somando membros e abatendo rateios internos

* \[ \] Testes unitários nas regras financeiras críticas (faturas, centavos e parcelamentos)

* \[ \] Modo Demonstração (*Demo Mode*) com dados fictícios para avaliação rápida de recrutadores

* \[ \] Deploy em produção (Front-end na Vercel, Back-end no Render/Railway e PostgreSQL no Neon)

## Autor

Desenvolvido por **Henrique Fantin** — Projeto criado para uso real em gestão financeira pessoal/familiar e demonstração de arquitetura full-stack.

## Licença

Este projeto está sob a licença MIT. Veja o arquivo [LICENSE](LICENSE) para mais detalhes.
