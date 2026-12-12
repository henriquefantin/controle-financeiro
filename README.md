# Controle Financeiro Pessoal & Familiar

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![Fastify](https://img.shields.io/badge/Fastify-000000?style=for-the-badge&logo=fastify&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma_7-2D3748?style=for-the-badge&logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)

Sistema full-stack (PWA) de gestão financeira pessoal com espaço familiar opcional, projetado para substituir planilhas complexas por uma aplicação escalável com suporte a múltiplas contas, motor atômico de parcelamentos, controle de faturas de cartão de crédito, rateio/reembolso de terceiros, orçamentos mensais e projeção de fluxo de caixa.

🔗 **Aplicação Online (Vercel):** https://controle-financeiro-seven-fawn-82.vercel.app  
📄 **Documentação Interativa da API (Swagger / OpenAPI):** https://controle-financeiro-di05.onrender.com/docs

> **Acesso rápido para avaliação (Conta Demo)**  
> **E-mail:** `demo@controlefinanceiro.app` · **Senha:** `Demo@2026`
> *Nota sobre hospedagem:* a API roda no plano gratuito do Render e entra em hibernação após 15 minutos de inatividade. A primeira requisição pode levar de 30 a 50 segundos para acordar o servidor.

---

## Preview da Aplicação

| Dashboard & Projeção | Lançamentos & Parcelamento |
| :---: | :---: |
| ![Dashboard](docs/images/dashboard.png) | ![Lançamentos](docs/images/transactions.png) |

| Faturas (Bruto × Líquido) | Versão Mobile (PWA) |
| :---: | :---: |
| ![Faturas](docs/images/invoices.png) | <img src="docs/images/mobile.png" width="240" /> |

---

## Sobre o Projeto

Este projeto nasceu de uma necessidade real: migrar uma planilha anual de controle financeiro — que já lidava com parcelamentos longos, múltiplos cartões, contas divididas e compras feitas para terceiros — para uma aplicação web moderna, instalável no celular, segura e à prova de inconsistências.

Mais do que um CRUD de receitas e despesas, a arquitetura foi desenhada com rigor de engenharia para resolver problemas clássicos de sistemas financeiros, como **precisão monetária**, **prevenção de dupla contagem em faturas e sub-tetos de orçamento**, **atomicidade em parcelamentos**, **separação entre valor bruto de fatura e custo líquido real** e **expansibilidade do uso individual para o familiar sob demanda**.

## Principais Funcionalidades

* **Dashboard Analítico & Projeção de 6 Meses:** KPIs mensais consolidados (receitas, gasto bruto, abatimento por reembolsos, gasto líquido e saldo), gráfico de categorias expansível por subcategoria e projeção dos próximos 6 meses combinando parcelas assumidas, recorrências ativas e alívio automático de parcelas que encerram (com alternância de despesas variáveis estimadas).
* **Motor de Parcelamentos (`X/Y`):** Lançamento único que gera automaticamente todas as parcelas futuras de forma atômica, alocando cada uma na fatura correspondente com distribuição determinística de centavos.
* **Gestão Inteligente de Cartões e Faturas:** Cálculo automático da fatura de destino com base no dia de fechamento (`closingDay`) de cada cartão, diferenciando **Fatura Bruta**, **Reembolsos de Terceiros** e **Custo Líquido Real**.
* **Rateio e Reembolso de Terceiros (`Splits`):** Controle individual de valores pagos para terceiros (parentes/cônjuge), com baixa de recebimento e abatimento automático do gasto líquido efetivo.
* **Taxonomia em 3 Níveis com Auto-Sugestão:** Padronização em **Categoria → Subcategoria → Estabelecimento** (ex.: *Alimentação → Marmita → Bom Paladar*), preenchendo automaticamente categoria e subcategoria ao selecionar o estabelecimento.
* **Classificação por Natureza de Custo:** Organização das despesas em **Fixas**, **Variáveis**, **Assinaturas** e **Sazonais**.
* **Recorrências com Alerta de Cancelamento:** Geração idempotente de despesas fixas e assinaturas mensais, incluindo alertas programados para cancelamento de serviços temporários ou promocionais.
* **Orçamento Mensal (Previsto × Realizado):** Tetos mensais por categoria ou subcategoria com prevenção de dupla contagem em sub-tetos e cópia idempotente de orçamentos entre meses.
* **Uso Individual com Espaço Familiar Opcional (`Household` & `HouseholdInvite`):** Todo usuário começa com controle totalmente independente das próprias contas, categorias, lançamentos e orçamentos. Opcionalmente, pode criar um espaço familiar, gerar códigos de convite temporários (`FAM-XXXX`) com expiração e gerenciar membros/titularidade sem migração de dados.
* **PWA Instalável:** Configurado com `manifest.json` e ícones dedicados (`apple-touch-icon.png`) para instalação na tela inicial no iOS e Android em modo *standalone*.

## Arquitetura e Stack Tecnológica

A escolha da stack priorizou **integridade transacional (ACID)**, **tipagem ponta a ponta**, **documentação automática de contratos** e **alta performance em consultas analíticas**.

| Camada | Tecnologias | Justificativa Arquitetural |
| :--- | :--- | :--- |
| **Front-end** | React, Vite, TypeScript, Tailwind CSS, shadcn/ui (Base UI), TanStack Query, React Router, Axios, React Hook Form, Zod, Recharts, Sonner | SPA responsiva (PWA) com cache inteligente, interceptor de renovação silenciosa de JWT, validação tipada de formulários e visualizações interativas. |
| **Back-end** | Node.js, TypeScript, **Fastify + Zod** (`fastify-type-provider-zod`), OpenAPI/Swagger, **Prisma ORM v7** (`@prisma/adapter-pg`), JWT (`@fastify/jwt`), bcryptjs | API REST de alta performance com validação nativa de schemas nas rotas, geração automática do Swagger em `/docs`, autenticação via Access Token + Refresh Token em cookie `httpOnly` e validação de ambiente no boot. |
| **Testes** | Vitest | Suíte automatizada de testes unitários isolada do banco de dados, validando regras financeiras críticas em milissegundos. |
| **Banco de Dados** | PostgreSQL (**Neon**) | Banco relacional com garantia ACID (essencial para criação atômica de parcelas e resgate seguro de convites) e agregações SQL eficientes. |
| **Deploy / Infra** | **Vercel** (Front-end) + **Render** (Back-end) | Deploy contínuo via GitHub, rewrite de rotas SPA (`vercel.json`), proxy reverso (`trustProxy: true`), health check em `/health` e cookies cross-site seguros (`sameSite: 'none'; secure: true`). |

## Regras de Negócio & Decisões de Engenharia

Para garantir integridade contábil e evitar bugs comuns em aplicações financeiras, o sistema adota **7 Regras de Ouro**:

1. **Precisão Monetária (Centavos em Inteiro):** Nenhum valor financeiro usa `FLOAT`. Todos os valores são armazenados em centavos (`Int`, ex.: `13575` para `R$ 135,75`) e formatados apenas na interface. Em parcelamentos com resto na divisão (`total % n`), o centavo excedente é alocado de forma determinística na primeira parcela.
2. **Prevenção de Dupla Contagem no Cartão:** Compras no crédito são contabilizadas como `EXPENSE`. O pagamento da fatura ao banco é registrado como `INVOICE_PAYMENT`, debitando a conta corrente sem jamais ser somado novamente aos gráficos de despesas por categoria.
3. **Alocação por Data de Corte (`closingDay`):** Compras realizadas após o dia de fechamento do cartão são vinculadas automaticamente à fatura do ciclo seguinte, garantindo conciliação exata com o aplicativo do banco.
4. **Atomicidade e Idempotência:**
   * A criação de parcelamentos (`InstallmentGroup` + `N` transações + `Splits` + faturas futuras) e o resgate de convites familiares ocorrem dentro de transações atômicas (`prisma.$transaction`).
   * A geração de contas recorrentes mensais e a cópia de orçamentos entre meses são idempotentes, impedindo duplicidades em execuções repetidas.
5. **Visão Dupla (Fluxo de Caixa × Custo Efetivo):**
   * *Fatura Bruta:* soma integral dos lançamentos da fatura (o que sai do caixa para o banco).
   * *Custo Líquido Real:* valor do lançamento descontado de eventuais `TransactionSplit` reembolsáveis por terceiros, refletindo o hábito de consumo real nos dashboards e orçamentos.
6. **Preservação Histórica (Arquivamento Não Destrutivo):** Contas, categorias, subcategorias e estabelecimentos utilizam arquivamento (`isArchived`) em vez de exclusão física. Reajustes em contas recorrentes ou parcelas afetam apenas lançamentos futuros (`PENDING`), mantendo meses anteriores intactos.
7. **Isolamento Individual com Compartilhamento Familiar Opcional (`User`-first):** Todos os registros financeiros pertencem ao `User`, tornando o `Household` totalmente opcional (`householdId` anulável). Qualquer usuário pode utilizar o app sozinho e ingressar ou sair de um espaço familiar futuramente sem perda ou migração de dados — preparando a base para visualização de membros e consolidação familiar.

## Modelagem de Dados (DER)

<p align="center">
  <img src="docs/images/modelagem.png" alt="Modelagem de Dados (DER)" width="750" />
</p>

## Fluxograma de Lançamentos

<p align="center">
  <img src="docs/images/fluxograma.png" alt="Fluxograma de lançamentos" width="750" />
</p>

## Estrutura do Repositório

O projeto segue uma organização em **monorepo**, separando claramente interface, API e suíte de testes:

```text
controle-financeiro/
└── apps/
    ├── web/                         # Front-end (React + Vite + TypeScript + Tailwind + shadcn/ui)
    │   ├── public/                  # manifest.json, apple-touch-icon.png e ícones PWA
    │   ├── vercel.json              # Regra de rewrite para rotas SPA (React Router)
    │   └── src/
    │       ├── components/          # ui/ (shadcn/ui Base UI) e layout/ (AppLayout, Sidebar, Topbar)
    │       ├── contexts/            # AuthContext e PeriodContext
    │       ├── hooks/               # Hooks customizados integrados ao TanStack Query
    │       ├── lib/                 # Cliente Axios com refresh automático, formatadores (centavos/datas)
    │       ├── pages/               # Telas por módulo (auth, dashboard, transactions, invoices, budgets, recurring, splits, settings)
    │       ├── routes/              # AppRoutes (PrivateRoute / PublicRoute)
    │       ├── services/            # Funções tipadas de comunicação com a API
    │       └── types/               # Interfaces TypeScript espelhando os contratos OpenAPI
    └── api/                         # Back-end (Node.js + TypeScript + Fastify + Zod + Prisma 7)
        ├── prisma/                  # schema.prisma, migrations/ e seed.ts
        ├── tests/                   # Suíte automatizada de testes unitários com Vitest
        └── src/
            ├── config/              # Validação de ambiente (env.ts) e instância Prisma (prisma.ts)
            ├── controllers/         # Controladores HTTP por domínio
            ├── errors/              # Classe de erro de domínio (AppError)
            ├── middlewares/         # authGuard, errorHandler e schemas Zod de validação/Swagger
            ├── routes/              # Router central e plugins de rotas por módulo
            ├── services/            # Regras de negócio financeiras (parcelamento, faturas, dashboard, família)
            └── types/               # Extensões de tipagem (@fastify/jwt)
```

## Principais Endpoints da API

A especificação completa (schemas de entrada, filtros, respostas e testes interativos) está disponível em **`/docs`** (Swagger UI) e **`/docs/json`** (OpenAPI).

| Módulo | Método | Rota | Descrição |
| :--- | :--- | :--- | :--- |
| **Sistema** | `GET` | `/health` | Health check da API para monitoramento em produção |
| **Auth** | `POST` | `/auth/register` | Cria conta individual ou já vinculada via `inviteCode` opcional |
| **Auth** | `POST` | `/auth/login` | Autentica e retorna Access Token + Refresh Token (`httpOnly`) |
| **Auth** | `POST` | `/auth/refresh` | Rotaciona e renova o Access Token via cookie `refreshToken` |
| **Auth** | `POST` | `/auth/logout` | Encerra a sessão removendo o cookie `httpOnly` |
| **Auth** | `GET` | `/auth/me` | Retorna o perfil do usuário autenticado |
| **Família** | `GET / POST` | `/household` | Consulta ou cria espaço familiar vinculando o criador como `OWNER` |
| **Família** | `GET / POST` | `/household/invites` | Lista ou gera convites temporários (`FAM-XXXX`) com expiração |
| **Família** | `POST` | `/household/join` | Vincula uma conta existente ao espaço familiar usando código de convite |
| **Família** | `GET / POST / PATCH` | `/household/members`, `/leave`, `/transfer-ownership` | Gestão de membros, saída segura e transferência de titularidade |
| **Cadastros** | `GET / POST / PUT / PATCH` | `/accounts`, `/categories`, `/merchants` | Gerenciamento e arquivamento de contas, taxonomia em 3 níveis e estabelecimentos |
| **Lançamentos** | `GET / POST / PATCH` | `/transactions`, `/transactions/:id/pay` | Listagem filtrada, criação única/parcelada e quitação de lançamentos |
| **Faturas** | `GET / POST` | `/invoices`, `/invoices/:id/pay` | Detalhamento (Bruto, Reembolsos e Líquido) e pagamento via `INVOICE_PAYMENT` |
| **Rateios** | `GET / PATCH` | `/splits`, `/splits/:id/receive` | Acompanhamento e baixa de reembolsos de terceiros |
| **Recorrências** | `GET / POST` | `/recurring-rules`, `/alerts`, `/generate` | Cadastro de contas fixas/assinaturas, alertas de cancelamento e geração idempotente |
| **Orçamentos** | `GET / PUT / POST` | `/budgets` | Gestão de tetos mensais (Previsto × Realizado) e cópia entre meses |
| **Dashboard** | `GET` | `/dashboard/summary` | KPIs mensais, breakdown por categoria/subcategoria e alertas |
| **Dashboard** | `GET` | `/dashboard/forecast` | Projeção de compromissos e alívio de parcelas para os próximos 6 meses |

## Testes Automatizados

As regras financeiras críticas do back-end são validadas de forma automatizada com **Vitest**, com o Prisma isolado por mocks em memória (sem depender de conexão externa ao banco):

* Divisão determinística de centavos e geração de datas em parcelamentos;
* Cálculo de resumo de faturas (Bruto × Reembolsos × Líquido) e corte por `closingDay`;
* Cálculo de percentuais, status e anti-dupla contagem de orçamentos;
* Projeção financeira de 6 meses e desalocação de parcelas encerradas;
* Regras de integridade do módulo familiar (convites, expiração, concorrência e transferência de titularidade).

```bash
cd apps/api
npm test
```

## Como Executar Localmente

### Pré-requisitos

* **Node.js** `>= 20.x` (recomendado v22 LTS)
* **PostgreSQL** `>= 15.x` (local, Docker ou instância gratuita no Neon)
* **npm**

### 1. Clone o repositório

```bash
git clone [https://github.com/henriquefantin/controle-financeiro.git](https://github.com/henriquefantin/controle-financeiro.git)
cd controle-financeiro
```

### 2. Configure o Back-end (`apps/api`)

```bash
cd apps/api
npm install
```

Crie o arquivo `apps/api/.env` com as variáveis abaixo:

```env
DATABASE_URL="postgresql://usuario:senha@localhost:5432/controle_financeiro?schema=public"
JWT_SECRET="sua-chave-secreta-aleatoria-com-pelo-menos-16-caracteres"
PORT=3333
NODE_ENV=development
FRONTEND_URL="http://localhost:5173"

# Opcionais (usados pelo script prisma/seed.ts)
SEED_USER_EMAIL="demo@controlefinanceiro.app"
SEED_USER_PASSWORD="Demo@2026"
```

Execute as migrations, gere o Prisma Client, popule a base inicial e inicie o servidor:

```bash
npx prisma migrate dev
npx prisma generate
npm run db:seed
npm run dev
```

A API ficará disponível em `http://localhost:3333` e a documentação Swagger em `http://localhost:3333/docs`.

### 3. Configure o Front-end (`apps/web`)

Em outro terminal:

```bash
cd apps/web
npm install
```

Crie o arquivo `apps/web/.env`:

```env
VITE_API_URL="http://localhost:3333"
```

Inicie a aplicação:

```bash
npm run dev
```

Acesse `http://localhost:5173`.

## Roadmap de Desenvolvimento

### Fase 1 — MVP Funcional (Uso Individual Diário)
- [x] Setup do monorepo (`apps/web` + `apps/api`) com TypeScript, Fastify + Zod e Prisma 7
- [x] Autenticação JWT (Access Token + Refresh Token em cookie `httpOnly` com renovação automática)
- [x] CRUD e arquivamento de Contas/Cartões, Categorias, Subcategorias e Estabelecimentos
- [x] Lançamento de Receitas e Despesas com filtros, busca e controle de status (`PENDING` / `PAID`)

### Fase 2 — Motor Financeiro & Espaço Familiar Opcional
- [x] Motor atômico de parcelamentos (`InstallmentGroup`) com precisão em centavos
- [x] Alocação automática de faturas por `closingDay` e pagamento via `INVOICE_PAYMENT` sem dupla contagem
- [x] Despesas recorrentes/assinaturas com geração idempotente e alertas de cancelamento
- [x] Rateio e controle de reembolsos de terceiros (`TransactionSplit`)
- [x] Módulo de `Household` opcional com convites (`FAM-XXXX`), revogação e transferência de titularidade

### Fase 3 — Dashboards, Qualidade & Produção
- [x] Painel de Orçamento Mensal (Previsto × Realizado, sub-tetos sem dupla contagem e cópia entre meses)
- [x] Dashboard analítico com categorias expansíveis e projeção financeira de 6 meses
- [x] Suíte de testes unitários automatizados com Vitest nas regras financeiras críticas
- [x] Suporte a PWA (ícones e instalação na tela inicial no iOS/Android)
- [x] Deploy em produção (Vercel + Render + Neon)

### Próximas Evoluções
- [ ] Visualização somente leitura de outros membros da família (`?scope=<memberId>`)
- [ ] Dashboard Familiar Consolidado (`?scope=household`) somando membros e abatendo rateios internos
- [ ] Pipeline de CI (GitHub Actions) executando build e `npm test` a cada push
- [x] Melhorias de UX para percepção de carregamento (*cold start* da API gratuita)

## Autor

Desenvolvido por **Henrique Fantin** — projeto criado para uso real em gestão financeira pessoal/familiar e demonstração de arquitetura full-stack.

* **GitHub:** [github.com/henriquefantin](https://github.com/henriquefantin)
* **LinkedIn:** [linkedin.com/in/henrique-fantin/](https://www.linkedin.com/in/henrique-fantin/)

## Licença

Este projeto está sob a licença MIT. Veja o arquivo [LICENSE](LICENSE) para mais detalhes.