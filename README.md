<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/header/graph.svg?title=AgendaF%C3%A1cil&subtitle=API+REST+de+agendamento+com+BDD%2C+Fault+Injection+e+k6&align=left&mode=dark" /><img alt="AgendaFácil" src="https://shieldcn.dev/header/graph.svg?title=AgendaF%C3%A1cil&subtitle=API+REST+de+agendamento+com+BDD%2C+Fault+Injection+e+k6&align=left&mode=light" /></picture>
</p>

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/github/stars/BGLuis/TF-Testes.svg?variant=secondary&size=sm&mode=dark" /><img alt="GitHub Stars" src="https://shieldcn.dev/github/stars/BGLuis/TF-Testes.svg?variant=secondary&size=sm&mode=light" /></picture>
  <picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/github/forks/BGLuis/TF-Testes.svg?variant=secondary&size=sm&mode=dark" /><img alt="GitHub Forks" src="https://shieldcn.dev/github/forks/BGLuis/TF-Testes.svg?variant=secondary&size=sm&mode=light" /></picture>
  <picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/github/watchers/BGLuis/TF-Testes.svg?variant=secondary&size=sm&mode=dark" /><img alt="Watchers" src="https://shieldcn.dev/github/watchers/BGLuis/TF-Testes.svg?variant=secondary&size=sm&mode=light" /></picture>
  <picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/github/contributors/BGLuis/TF-Testes.svg?theme=emerald&size=sm&mode=dark" /><img alt="Contributors" src="https://shieldcn.dev/github/contributors/BGLuis/TF-Testes.svg?theme=emerald&size=sm&mode=light" /></picture>
  <picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/github/license/BGLuis/TF-Testes.svg?variant=ghost&size=sm&mode=dark" /><img alt="License" src="https://shieldcn.dev/github/license/BGLuis/TF-Testes.svg?variant=ghost&size=sm&mode=light" /></picture>
</p>

<p align="center">
  <img alt="TypeScript" src="https://shieldcn.dev/badge/Language-TypeScript-3178C6.svg?logo=typescript&variant=branded&size=sm" />
  <img alt="NestJS" src="https://shieldcn.dev/badge/Framework-NestJS-E0234E.svg?logo=nestjs&variant=branded&size=sm" />
  <img alt="MySQL" src="https://shieldcn.dev/badge/Database-MySQL-4479A1.svg?logo=mysql&variant=branded&size=sm" />
  <img alt="Docker" src="https://shieldcn.dev/badge/Tool-Docker-2496ED.svg?logo=docker&variant=branded&size=sm" />
  <img alt="k6" src="https://shieldcn.dev/badge/Tool-k6-7D64FF.svg?logo=k6&variant=branded&size=sm" />
</p>

# 📖 Sobre

O **AgendaFácil** é uma API REST simplificada para gerenciamento de agendamentos de serviços, construída com **NestJS 11**, **TypeORM**, **MySQL 8.0**, **Swagger** e **Docker**. O projeto implementa consulta de serviços, criação transacional de agendamentos com detecção de conflitos por duração, listagem, cancelamento com liberação imediata de horário e consulta de disponibilidade, além de uma suíte completa cobrindo **BDD** (`jest-cucumber` + `Supertest`), **Fault Injection** (`Jest`) e **Testes de Desempenho** (`k6` em Docker).

### Escopo Implementado

#### Requisitos Funcionais (`RF01` a `RF05`)

| ID | Requisito Funcional | Endpoint |
| :--- | :--- | :--- |
| **RF01** | Consultar serviços disponíveis (nome, descrição, preço e duração) | `GET /services` |
| **RF02** | Realizar agendamento (cliente, serviço, data e horário) | `POST /appointments` |
| **RF03** | Consultar agendamentos cadastrados (geral e por ID) | `GET /appointments` e `GET /appointments/:id` |
| **RF04** | Cancelar um agendamento existente | `PATCH /appointments/:id/cancel` |
| **RF05** | Verificar disponibilidade de horários, impedindo conflitos | `GET /appointments/availability` |

#### Regras de Negócio (`RN01` a `RN07`)

- **RN01**: Todo agendamento exige `customerName` e `customerContact` preenchidos.
- **RN02**: Somente serviços previamente cadastrados e ativos podem ser agendados (seed automático inicializa 3 serviços no startup, com IDs fixos — ver [Serviços semeados](#serviços-semeados)).
- **RN03**: Agendamentos para datas ou horários passados são rejeitados (`400 Bad Request`).
- **RN04**: Não podem existir dois agendamentos `CONFIRMED` sobrepostos considerando `scheduledAt` e `durationMinutes` do serviço (`409 Conflict`).
- **RN05**: Somente agendamentos existentes e não cancelados podem ser cancelados (`404` / `409`).
- **RN06**: O cancelamento altera o status para `CANCELLED` e libera o horário imediatamente.
- **RN07**: A confirmação ocorre somente após todas as validações serem concluídas dentro de uma transação no banco de dados.

### Estrutura e Relatório

```text
├── src/
│   ├── common/filters/        # Filtro global de exceções (tratamento de falhas/timeouts)
│   ├── services/              # RF01 + seed automático de serviços
│   ├── appointments/          # RF02–RF05 + regras RN01–RN07
│   ├── app.module.ts          # Configuração TypeORM (MySQL / sqljs para testes)
│   ├── app.setup.ts           # Pipes globais, filtro de exceção e Swagger
│   └── main.ts                # Bootstrap da API
├── test/
│   ├── bdd/                   # Desafio 1: .feature (pt) + step definitions
│   ├── fault-injection/       # Desafio 2: injeção de falhas em persistência e timeout
│   └── performance/           # Desafio 3: script k6 (availability-load.js)
├── docs/
│   ├── relatorio-testes.md    # Relatório técnico completo dos 3 desafios
│   ├── roteiro-video.md       # Roteiro do vídeo demonstrativo
│   ├── apresentacao.pptx      # Slides do vídeo (com notas do apresentador)
│   ├── apresentacao.pdf       # Slides em PDF
│   └── evidence/              # Evidências brutas das execuções (logs e JSONs)
├── Dockerfile
└── docker-compose.yml
```

Os resultados detalhados, análises de falhas e comparações dos experimentos de carga estão documentados em [docs/relatorio-testes.md](docs/relatorio-testes.md).

### Serviços semeados

Na inicialização (com a tabela vazia), a API cadastra 3 serviços com IDs fixos:

| Serviço | Duração | Preço | ID |
| :--- | :---: | :---: | :--- |
| Corte de Cabelo | 30 min | R$ 60,00 | `11111111-1111-4111-8111-111111111111` |
| Barba Completa | 30 min | R$ 45,00 | `22222222-2222-4222-8222-222222222222` |
| Consultoria de Imagem | 60 min | R$ 120,00 | `33333333-3333-4333-8333-333333333333` |

Os exemplos do Swagger (`/docs`) já usam o serviço **Corte de Cabelo** e a data **`2030-01-15` às 14:00 UTC**, então basta clicar em *Try it out* → *Execute*. Os IDs de agendamento são gerados na criação: copie o `id` retornado pelo `POST /appointments` para usar em `GET /appointments/{id}` e `PATCH /appointments/{id}/cancel`. Para voltar a um banco limpo: `docker compose down -v && docker compose up -d`.

### Resultados de Desempenho (`k6` em Docker)

Testes executados em container Docker contra `GET /appointments/availability` (MySQL 8.0 com `DB_POOL_LIMIT=10`):

| Métrica | 10 VUs (1 min) | 30 VUs (1 min) | 300 VUs (1 min — estresse) |
| :--- | :---: | :---: | :---: |
| **Total de requisições** | 191.134 | 209.879 | 185.505 |
| **Tempo médio (`avg`)** | 3,10 ms | 8,53 ms | 96,98 ms |
| **Percentil 95 (`p95`)** | 4,29 ms | 10,24 ms | 107,41 ms |
| **RPS (`req/s`)** | 3.184,50 | 3.497,21 | 3.089,12 |
| **Taxa de erros** | 0% | 0% | 0% |

Mesmo sob **300 usuários virtuais simultâneos**, a aplicação manteve **0% de erros** e sem falhas nos logs da API, evidenciando o comportamento esperado de fila/saturação no event loop e no pool de `10` conexões MySQL (teto de ~3.100–3.500 req/s com crescimento de latência média para `96,98 ms`).

# 📋 Motivo

Trabalho Final da disciplina de Teste de Software da PUC Minas, conforme especificado em [Enuciado.pdf](Enuciado.pdf), com o objetivo de desenvolver a API AgendaFácil e avaliar sua qualidade por meio de BDD, Fault Injection e Testes de Desempenho sob diferentes condições de carga.

# 💻 Como iniciar

### Requisitos

- [Docker](https://docs.docker.com/get-docker/) e Docker Compose *(opção Docker)*
- [MySQL](https://dev.mysql.com/downloads/) `8.0` *(gerenciado automaticamente via container no Docker Compose)*
- [k6](https://k6.io/docs/get-started/installation/) `grafana/k6:latest` *(executado via container no Docker Compose)*
- [Node.js](https://nodejs.org/) `22-alpine` no Docker / `22+` *(execução local e suítes Jest)*

### Instalação

1. Clone o repositório:

   ```sh
   git clone https://github.com/BGLuis/TF-Testes.git
   ```

2. Entre no diretório do projeto:

   ```sh
   cd TF-Testes
   ```

#### Opção 1: Docker

3. Suba os containers (MySQL 8.0 + API NestJS):

   ```sh
   docker compose up -d --build
   ```

   Após iniciar:
   - **API Base URL**: `http://localhost:3001` (configurável via `API_HOST_PORT`)
   - **Swagger UI**: `http://localhost:3001/docs`
   - **MySQL externo**: `localhost:3307` (configurável via `DB_HOST_PORT`)

4. Execute os experimentos de desempenho com `k6` em Docker (Desafio 3):

   ```sh
   # Experimento A — 10 usuários virtuais simultâneos por 1 minuto
   docker compose --profile perf run --rm k6 run \
     -e VUS=10 -e DURATION=1m -e OUT_FILE=/results/exp-a-10vus.json \
     /scripts/availability-load.js

   # Experimento B — 30 usuários virtuais simultâneos por 1 minuto
   docker compose --profile perf run --rm k6 run \
     -e VUS=30 -e DURATION=1m -e OUT_FILE=/results/exp-b-30vus.json \
     /scripts/availability-load.js

   # Teste de estresse adicional — 300 usuários virtuais simultâneos por 1 minuto
   docker compose --profile perf run --rm k6 run \
     -e VUS=300 -e DURATION=1m /scripts/availability-load.js
   ```

   Para encerrar os containers:

   ```sh
   docker compose down
   ```

#### Opção 2: Execução local

3. Instale as dependências e execute as suítes de testes (unitários, BDD e Fault Injection):

   ```sh
   npm install && npm run test:all
   ```

   Scripts disponíveis em `package.json`:
   - `npm run test:unit` — testes unitários (`src/**/*.spec.ts`)
   - `npm run test:bdd` — Desafio 1: cenários BDD (`test/bdd/`)
   - `npm run test:fault` — Desafio 2: Fault Injection (`test/fault-injection/`)
   - `npm run start:dev` — executa a API localmente em modo desenvolvimento (requer MySQL acessível conforme `.env`)

# ⚙️ Variáveis de Ambiente

Definidas em [.env.example](.env.example):

| Variável | Descrição | Padrão |
| :--- | :--- | :--- |
| `PORT` | Porta interna de escuta da API NestJS | `3000` |
| `API_HOST_PORT` | Porta exposta no host para a API no Docker Compose | `3001` |
| `DB_TYPE` | Driver de banco de dados (`mysql` ou `sqljs` em testes) | `mysql` |
| `DB_HOST` | Host do servidor MySQL | `db` |
| `DB_PORT` | Porta interna do MySQL | `3306` |
| `DB_HOST_PORT` | Porta exposta no host para o MySQL no Docker Compose | `3307` |
| `DB_USERNAME` | Usuário da aplicação no MySQL | `agendafacil` |
| `DB_PASSWORD` | Senha da aplicação no MySQL | `agendafacil_pass` |
| `DB_DATABASE` | Nome do banco de dados da aplicação | `agendafacil` |
| `MYSQL_ROOT_PASSWORD` | Senha do usuário `root` do container MySQL | `root_pass` |
| `DB_TIMEOUT_MS` | Timeout em milissegundos para consultas protegidas (`RF05`) | `5000` |

# 🤝 Contribuidores

<a href="https://github.com/BGLuis/TF-Testes/graphs/contributors">
  <picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/contributors/BGLuis/TF-Testes.svg?title=false&preset=transparent&border=false&mode=dark" /><img alt="Contribuidores" src="https://shieldcn.dev/contributors/BGLuis/TF-Testes.svg?title=false&preset=transparent&border=false&mode=light" /></picture>
</a>

# 📄 Licença

Distribuído sob a licença [MIT](LICENSE).
