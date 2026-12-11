# Roteiro do Vídeo — AgendaFácil (Trabalho Final de Teste de Software)

> **Apresentador:** 1 pessoa
> **Duração alvo:** ~10–12 minutos
> **Formato:** gravação de tela (VS Code, terminal, navegador com Swagger) + voz. Slides opcionais apenas na abertura e conclusão. O enunciado exige **evidências reais** e proíbe vídeo só com slides.

---

## Checklist antes de gravar

- [ ] `docker compose up -d --build` já executado e API respondendo em `http://localhost:3001/docs`.
- [ ] `npm install` feito (para rodar `npm run test:bdd` e `npm run test:fault` ao vivo).
- [ ] Abas abertas no VS Code:
  - `test/bdd/features/appointments.feature`
  - `test/bdd/appointments.steps.ts`
  - `test/fault-injection/appointments-fault.spec.ts`
  - `src/common/filters/all-exceptions.filter.ts`
  - `src/appointments/appointments.service.ts` (método `create` e `withTimeout`)
  - `test/performance/availability-load.js`
  - `docs/relatorio-testes.md`
- [ ] Terminal com fonte grande (≥ 16pt) e limpo (`clear`).
- [ ] Banco limpo (`docker compose down -v && docker compose up -d`). Os exemplos do Swagger já vêm preenchidos (serviço Corte de Cabelo `11111111-1111-4111-8111-111111111111`, data `2030-01-15`, 14:00 UTC): basta "Try it out" → "Execute".
- [ ] Opcional: se não quiser esperar 2 min de k6 ao vivo, rode o Experimento A ao vivo e mostre o B pelo JSON/log já gerado (corte de edição).

---

## Cena 1 — Abertura e apresentação do sistema (≈ 1 min 30 s)

**Tela:** README no GitHub/VS Code → depois Swagger (`/docs`).

**Fala:**

> Olá! Neste vídeo vou apresentar o trabalho final de Teste de Software: o **AgendaFácil**, uma API REST simplificada para agendamento de serviços.
>
> O objetivo do trabalho não é construir um sistema complexo, mas mostrar como três técnicas de teste — **BDD**, **Fault Injection** e **Teste de Desempenho** — ajudam a avaliar a qualidade de uma aplicação.
>
> Em relação à stack: a API foi feita em **NestJS com TypeScript**, persistência em **MySQL 8** via **TypeORM**, documentação com **Swagger**, e tudo roda em **Docker Compose**. Nos testes usei **jest-cucumber com Supertest** para BDD, **Jest** com spies e mocks para injeção de falhas e **k6** para desempenho.
>
> Implementei todos os requisitos do catálogo, de RF01 a RF05: consultar serviços, criar agendamento, listar e buscar agendamento, cancelar e consultar disponibilidade de horários. E também as regras de negócio RN01 a RN07 — por exemplo: nome e contato obrigatórios, nada de datas passadas, nenhum conflito de horário considerando a duração do serviço, e o cancelamento liberando o horário.

**Ação na tela (demo rápida no Swagger):**

1. `GET /services` → mostrar os 3 serviços do seed (Corte de Cabelo 30 min, Barba Completa 30 min, Consultoria de Imagem 60 min).
   > Aqui estão os serviços cadastrados automaticamente na inicialização, com nome, descrição, preço e duração.
2. `GET /appointments/availability` (exemplo pronto) → mostrar `availableSlots`.
3. `POST /appointments` (exemplo pronto, 14:00) → `201`, `status: "CONFIRMED"`. Copiar o `id` da resposta.
4. Repetir o mesmo `POST` → `409 Conflict`.
   > Se eu tento o mesmo horário de novo, a API rejeita com 409 — essa é a regra RN04 funcionando na aplicação real, com MySQL.
5. `PATCH /appointments/{id}/cancel` com o `id` copiado → `status: "CANCELLED"`.
6. (Opcional) Repetir o `POST` → volta a dar `201`: o horário foi liberado (RN06).

---

## Cena 2 — Desafio 1: BDD (≈ 2 min 30 s)

**Tela:** `test/bdd/features/appointments.feature`

**Fala:**

> O primeiro desafio é o BDD. Escrevi os cenários em português usando Gherkin, com a estrutura **Dado / Quando / Então**. São quatro cenários, cobrindo o que o enunciado pede: sucesso, falha e regra de negócio.

**Ação:** percorrer os cenários no arquivo, destacando cada um:

1. **Agendamento com sucesso em horário disponível** — *cenário de sucesso*.
   > Dado um serviço cadastrado e o horário das 10h livre, quando o cliente agenda, então o sistema confirma com status CONFIRMED.
2. **Impedir agendamento conflitante considerando a duração** — *falha + regra de negócio RN04*.
   > Esse é o mais interessante: um serviço de 60 minutos agendado às 14h. Outro cliente tenta às 14h30. Não é o mesmo horário, mas há sobreposição por causa da duração — e o sistema rejeita com 409.
3. **Impedir agendamento em data passada** — *falha, RN03*.
   > Data em 2020 é rejeitada com 400.
4. **Cancelar agendamento e liberar o horário** — *regras RN05 e RN06*.
   > Crio às 16h, confirmo que o horário sai da lista de disponíveis, cancelo, e verifico que um novo agendamento às 16h volta a ser aceito.

**Tela:** `test/bdd/appointments.steps.ts` (rolar rapidamente)

> Cada passo do Gherkin está ligado a um step definition que faz requisições HTTP reais com Supertest contra a aplicação NestJS completa — os mesmos controllers, services e validações. Nos testes o banco é um sql.js em memória, isolado, para que a suíte seja reprodutível.

**Tela:** terminal

```sh
npm run test:bdd
```

> Rodando agora... e os 4 cenários passam.

*(Deixar o resultado verde visível por 2–3 segundos.)*

---

## Cena 3 — Desafio 2: Fault Injection (≈ 3 min)

**Tela:** `docs/relatorio-testes.md` seção 3 ou slide simples com a tabela abaixo.

| # | Funcionalidade | Ponto de injeção | Falha | Esperado |
|---|---|---|---|---|
| 1 | RF02 `POST /appointments` | `manager.save` dentro da transação | `QueryFailedError` (deadlock) | 503 + rollback |
| 2 | RF05 `GET /availability` | `createQueryBuilder().getMany()` | atraso de 250 ms com timeout de 80 ms | 504 + recuperação |
| 3 | RF05 `GET /availability` | `serviceRepository.findOne` | `ECONNREFUSED` | 503 sem vazar IP/porta |

**Fala:**

> No segundo desafio, a ideia é provocar falhas de propósito e ver se a aplicação reage bem. E, como diz o enunciado, não basta lançar uma exceção: o importante é verificar a **resposta** e a **consistência dos dados**.

**Tela:** `test/fault-injection/appointments-fault.spec.ts` — Cenário 1

> **Cenário 1:** no momento de salvar o agendamento, dentro da transação, eu uso um `jest.spyOn` para fazer o `manager.save` lançar um erro de deadlock do MySQL.
>
> O que eu espero: a API responde **503 Service Unavailable** com uma mensagem amigável, **sem vazar o SQL** — e, mais importante, a transação faz rollback. O teste confere isso: depois da falha, `GET /appointments` retorna lista vazia e o horário das 11h continua disponível. Ou seja, não ficou nenhum registro parcial — a regra RN07 se mantém.

**Tela:** `src/common/filters/all-exceptions.filter.ts` (rápido)

> Quem traduz esses erros técnicos em respostas HTTP adequadas é esse filtro global de exceções.

**Tela:** spec — Cenário 2 + `withTimeout` em `appointments.service.ts`

> **Cenário 2:** simulo lentidão no banco. A consulta de agendamentos passa a demorar 250 ms, mas o timeout configurado é de 80 ms. A aplicação interrompe a espera e retorna **504 Gateway Timeout**. Depois removo o atraso e a próxima requisição volta a responder 200 — o servidor se recupera sozinho.

**Tela:** spec — Cenário 3

> **Cenário 3**, complementar: simulo o banco fora do ar, com `ECONNREFUSED`. A resposta é 503, e o teste garante que o endereço interno `127.0.0.1:3306` não aparece no corpo da resposta.

**Tela:** terminal

```sh
npm run test:fault
```

> Executando... os três cenários passam.

**Fala — análise e melhorias:**

> Que conclusões tirei? A transação protegeu os dados, mas um deadlock é um erro **transitório** — o cliente recebe erro numa situação que poderia se resolver com uma nova tentativa. Uma melhoria seria um **retry com backoff** para esse tipo de erro.
>
> No timeout, a resposta HTTP é liberada, mas a query continua rodando no MySQL. A melhoria seria usar `MAX_EXECUTION_TIME` no banco, e eventualmente um cache para a disponibilidade.
>
> E para o banco indisponível, faria sentido um endpoint de **health check** e um **circuit breaker**.

---

## Cena 4 — Desafio 3: Teste de Desempenho (≈ 3 min)

**Tela:** `test/performance/availability-load.js`

**Fala:**

> No terceiro desafio, testei o desempenho do endpoint `GET /appointments/availability`. Escolhi ele porque é o mais pesado: consulta o banco e calcula os horários livres considerando os agendamentos existentes e a duração do serviço.
>
> O script k6, no `setup`, busca um serviço e garante que exista um agendamento naquela data, para que o cálculo de conflitos seja realmente exercitado. Depois, cada usuário virtual fica chamando o endpoint e verifica se recebeu 200 e a lista de horários. No final, o `handleSummary` gera um JSON com as métricas pedidas: tempo médio, p95, requisições por segundo e taxa de erros.
>
> Os dois experimentos rodam com as mesmas condições: tudo em Docker, MySQL 8, pool de 10 conexões. Só muda o número de usuários: **10 no experimento A** e **30 no B**, ambos por 1 minuto.

**Tela:** terminal (ao vivo)

```sh
docker compose --profile perf run --rm k6 run \
  -e VUS=10 -e DURATION=1m -e OUT_FILE=/results/exp-a-10vus.json \
  /scripts/availability-load.js
```

*(Corte de edição durante a espera de 1 minuto; mostrar o resumo final.)*

```sh
docker compose --profile perf run --rm k6 run \
  -e VUS=30 -e DURATION=1m -e OUT_FILE=/results/exp-b-30vus.json \
  /scripts/availability-load.js
```

*(Corte de edição; mostrar o resumo. Depois abrir `docs/evidence/performance/exp-a-10vus.json` e `exp-b-30vus.json`.)*

**Tela:** tabela comparativa (relatório, seção 4)

| Métrica | A — 10 VUs | B — 30 VUs | Variação |
|---|---|---|---|
| Total de requisições | 191.134 | 209.879 | +9,8% |
| Tempo médio | 3,10 ms | 8,53 ms | +175% (2,75×) |
| p95 | 4,29 ms | 10,24 ms | +139% (2,39×) |
| RPS | 3.184,50 | 3.497,21 | +9,8% |
| Taxa de erros | 0% | 0% | estável |

> ⚠️ Se você rodar ao vivo, os números vão mudar um pouco. Fale sobre os números **que aparecerem na tela** e use a tabela só como referência.

**Fala — comparação e análise:**

> Comparando: a taxa de erros ficou em **zero** nos dois casos, então a API se manteve estável.
>
> Mas olha o que acontece com o tempo de resposta: ao triplicar os usuários, o tempo médio quase triplicou, de cerca de 3 para 8,5 milissegundos, e o p95 foi de 4,3 para 10,2.
>
> Enquanto isso, o throughput subiu **só uns 10%**. Ou seja, colocar três vezes mais usuários não fez a aplicação atender três vezes mais — ela já está perto do seu **ponto de saturação**. As requisições a mais estão só esperando na fila.
>
> Os gargalos que identifiquei são dois: o **event loop do Node**, que é single-thread e faz validação, serialização e o cálculo de horários em cada requisição; e o **pool de 10 conexões** com o MySQL — com 30 usuários, sempre tem gente esperando conexão.
>
> Como teste extra de estresse, rodei também com 300 usuários: continuou com 0% de erro, mas o tempo médio passou de 90 ms, confirmando o comportamento de fila.

**Fala — melhorias:**

> Para melhorar: criar um **índice composto** em `status, scheduledAt, endsAt`; colocar um **cache** da disponibilidade por serviço e data, invalidado quando houver novo agendamento ou cancelamento; e ajustar o pool e **escalar horizontalmente**, com várias instâncias ou cluster mode para usar mais núcleos de CPU.

---

## Cena 5 — Conclusão (≈ 1 min)

**Tela:** README / estrutura do repositório (ou um slide de encerramento).

**Fala:**

> Para fechar, os principais aprendizados:
>
> **Com o BDD**, escrever os cenários antes em linguagem natural deixou as regras de negócio claras — especialmente o conflito por duração, que é fácil de esquecer se você pensa só em "mesmo horário".
>
> **Com o Fault Injection**, percebi que testar só o caminho feliz não basta. Foi testando falhas que vi a importância da transação, do filtro global de exceções e de não vazar detalhes internos nas respostas.
>
> **Com o teste de desempenho**, ficou claro que "não dar erro" não significa "escalar bem": a latência cresceu e o throughput estagnou.
>
> Como **limitações**: os testes de BDD e fault injection usam banco em memória, não o MySQL real; o timeout não cancela a query no banco; e o teste de carga foi feito numa única máquina, com API, banco e k6 dividindo os mesmos recursos.
>
> As **melhorias propostas** são retry com backoff, timeout no nível do banco, health check com circuit breaker, índice, cache e escalonamento horizontal.
>
> Todo o código, os testes, os scripts, as evidências e as instruções para reproduzir estão no repositório. Obrigado!

---

## Mapa: requisitos do enunciado × cenas

| Item exigido no vídeo | Onde aparece |
|---|---|
| Contextualização do AgendaFácil, funcionalidades e tecnologias | Cena 1 |
| BDD: cenários + execução | Cena 2 |
| Fault Injection: pontos de injeção, demonstração, discussão | Cena 3 |
| Desempenho: experimentos, métricas, comparação | Cena 4 |
| Conclusão: aprendizados, limitações, melhorias | Cena 5 |
| Evidências reais (não só slides) | Swagger, testes e k6 rodando no terminal nas cenas 1–4 |
