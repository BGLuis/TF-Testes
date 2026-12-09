# Relatório Técnico de Testes — AgendaFácil

Este documento consolida os entregáveis técnicos exigidos por [Enuciado.pdf](../Enuciado.pdf) para os desafios de **BDD**, **Fault Injection** e **Teste de Desempenho** aplicados à API **AgendaFácil**.

---

## 1. Escopo, Funcionalidades e Regras de Negócio

- **Stack**: NestJS 11 (`@nestjs/core`, `@nestjs/common`, `@nestjs/swagger`, `@nestjs/typeorm`), TypeORM, MySQL 8.0, Jest + Supertest, `jest-cucumber`, `k6` e Docker/Docker Compose.
- **Requisitos Funcionais implementados**: `RF01` (`GET /services`), `RF02` (`POST /appointments`), `RF03` (`GET /appointments`, `GET /appointments/:id`), `RF04` (`PATCH /appointments/:id/cancel`) e `RF05` (`GET /appointments/availability`).
- **Regras de Negócio implementadas**:
  - `RN01`: Nome e contato do cliente obrigatórios via `CreateAppointmentDto`.
  - `RN02`: Somente serviços cadastrados e ativos (populados no startup por `ServicesService.seedIfEmpty`).
  - `RN03`: Proibição de agendamentos em datas ou horários passados (`400 Bad Request`).
  - `RN04`: Detecção de sobreposição de intervalo `[scheduledAt, endsAt)` entre agendamentos `CONFIRMED` (`409 Conflict`).
  - `RN05`: Apenas agendamentos existentes e ativos podem ser cancelados (`404 Not Found` / `409 Conflict`).
  - `RN06`: O cancelamento atualiza o status para `CANCELLED`, liberando o horário.
  - `RN07`: Validação e persistência atômicas dentro de transação (`DataSource.transaction`).

---

## 2. Desafio 1 — BDD (Behavior-Driven Development)

- **Ferramenta**: `jest-cucumber` + `Supertest` sobre a aplicação NestJS real (`AppModule` em modo `sqljs` isolado).
- **Especificação**: [appointments.feature](../test/bdd/features/appointments.feature)
- **Step Definitions**: [appointments.steps.ts](../test/bdd/appointments.steps.ts)
- **Evidência de execução**: [bdd.log](evidence/tests/bdd.log) (`4/4` cenários aprovados).

### Cenários Implementados (`Dado / Quando / Então`)
1. **Realizar agendamento com sucesso em horário disponível** *(Cenário de Sucesso — RF01, RF02, RF05)*: verifica serviço cadastrado e slot livre às `10:00`, realiza `POST /appointments` e valida HTTP `201` com `status = "CONFIRMED"`.
2. **Impedir agendamento em horário conflitante considerando a duração do serviço** *(Cenário de Falha + Regra de Negócio RN04 — RF02)*: agenda um serviço de `60 minutos` às `14:00`, tenta agendar às `14:30` e valida rejeição com HTTP `409 Conflict`.
3. **Impedir agendamento em data passada** *(Cenário de Falha — RN03 — RF02)*: solicita agendamento em data passada (`2020-01-10T10:00:00.000Z`) e valida HTTP `400 Bad Request`.
4. **Cancelar agendamento ativo e liberar o horário correspondente** *(Regra de Negócio RN05/RN06 — RF04, RF05)*: cria agendamento às `16:00`, confirma que o horário saiu da lista disponível, executa `PATCH /appointments/:id/cancel`, valida `status = "CANCELLED"` e comprova que novo agendamento às `16:00` volta a ser aceito (`201 Created`).

---

## 3. Desafio 2 — Fault Injection (Injeção de Falhas)

- **Suíte automatizada**: [appointments-fault.spec.ts](../test/fault-injection/appointments-fault.spec.ts)
- **Evidência de execução**: [fault-injection.log](evidence/tests/fault-injection.log) (`3/3` cenários aprovados).

### Cenário 1 — Exceção de banco durante persistência do agendamento (`RF02`)
1. **Funcionalidade e ponto de processamento**: `RF02` (`POST /appointments`) no ponto `manager.save(Appointment, appointment)` dentro de `DataSource.transaction` em `AppointmentsService.create`.
2. **Falha introduzida**: `QueryFailedError` simulando `ER_LOCK_DEADLOCK` no MySQL durante a gravação final.
3. **Comportamento esperado**: O `AllExceptionsFilter` intercepta o erro de banco e responde `503 Service Unavailable` com JSON padronizado sem vazar SQL/stack trace; a transação sofre rollback (`RN07`) sem gravar dados parciais.
4. **Execução e verificação**: HTTP `503` confirmado; `GET /appointments` retornou `[]` e `GET /appointments/availability` confirmou que o horário `11:00` permaneceu disponível.
5. **Análise e melhorias**: A transação protegeu a consistência dos dados, mas em picos reais de concorrência um deadlock transitório pode frustrar o cliente na primeira tentativa. **Melhoria proposta**: implementar política de *retry com backoff exponencial curto* (1 a 2 retentativas) exclusivamente para códigos transitórios idempotentes como `ER_LOCK_DEADLOCK`.

### Cenário 2 — Atraso excessivo / Timeout na consulta de disponibilidade (`RF05`)
1. **Funcionalidade e ponto de processamento**: `RF05` (`GET /appointments/availability`) na consulta `appointmentRepository.createQueryBuilder(...).getMany()` protegida por `AppointmentsService.withTimeout`.
2. **Falha introduzida**: Consulta simulada com atraso de `250ms` enquanto `DB_TIMEOUT_MS=80`.
3. **Comportamento esperado**: A aplicação interrompe a espera no limite configurado, responde `504 Gateway Timeout` com mensagem amigável e mantém o servidor íntegro para requisições futuras.
4. **Execução e verificação**: Primeira requisição retornou HTTP `504`; após remoção do atraso, a requisição seguinte retornou HTTP `200` normalmente.
5. **Análise e melhorias**: O timeout na aplicação evita bloqueio indefinido da resposta HTTP, porém a query subjacente no MySQL continua até finalizar se não houver cancelamento no driver. **Melhoria proposta**: configurar `MAX_EXECUTION_TIME` no nível de consulta MySQL (ou `AbortController`/pool timeout) e adicionar *cache de curta duração* (ex.: Redis com invalidação em `POST`/`PATCH`) para leituras de disponibilidade.

### Cenário 3 (Complementar) — Perda de conexão com banco na leitura de serviço (`RF05`)
1. **Funcionalidade e ponto de processamento**: `RF05` (`GET /appointments/availability`) no ponto `serviceRepository.findOne`.
2. **Falha introduzida**: Erro `ECONNREFUSED` simulando indisponibilidade do MySQL.
3. **Comportamento esperado e observado**: `AllExceptionsFilter` retornou HTTP `503 Service Unavailable` sem expor IP/porta internos (`127.0.0.1:3306`).
4. **Melhoria proposta**: Adicionar endpoint de healthcheck (`/health`) integrado ao `TypeOrmHealthIndicator` (`@nestjs/terminus`) e mecanismo de *Circuit Breaker* para degradar graciosamente quando o banco estiver fora do ar.

---

## 4. Desafio 3 — Teste de Desempenho (`k6` em Docker)

- **Endpoint testado**: `GET /appointments/availability` (`RF05`) — realiza consulta ao MySQL 8 + cálculo de slots livres considerando agendamentos existentes e duração do serviço.
- **Script utilizado**: [availability-load.js](../test/performance/availability-load.js)
- **Condições**: Stack completa em containers Docker (`agendafacil-db` MySQL 8.0 + `agendafacil-api` NestJS com `DB_POOL_LIMIT=10` + `grafana/k6`).

### Resultados Coletados

| Métrica | Experimento A (10 VUs, 1 min) | Experimento B (30 VUs, 1 min) | Variação (A → B) |
| :--- | :---: | :---: | :---: |
| **Total de requisições** | 191.134 | 209.879 | +9,81% |
| **Tempo médio de resposta (avg)** | 3,10 ms | 8,53 ms | +175,16% (2,75x) |
| **Percentil 95 (p95)** | 4,29 ms | 10,24 ms | +138,69% (2,39x) |
| **Requisições por segundo (RPS)** | 3.184,50 req/s | 3.497,21 req/s | +9,82% |
| **Taxa de erros** | 0% | 0% | Estável (0%) |

Evidências brutas:
- Experimento A: [exp-a-10vus.json](evidence/performance/exp-a-10vus.json) | [exp-a-10vus.log](evidence/performance/exp-a-10vus.log)
- Experimento B: [exp-b-30vus.json](evidence/performance/exp-b-30vus.json) | [exp-b-30vus.log](evidence/performance/exp-b-30vus.log)

### Comparação e Análise Crítica
1. **Taxa de erros**: Manteve-se em `0%` em ambos os experimentos, mostrando estabilidade funcional da API e do pool MySQL até 30 usuários virtuais simultâneos.
2. **Degradação de latência**: Ao triplicar a concorrência de `10` para `30` VUs, o tempo médio saltou de `3,10 ms` para `8,53 ms` (+175%) e o `p95` subiu de `4,29 ms` para `10,24 ms` (+139%).
3. **Saturação de vazão (RPS)**: O ganho de throughput foi apenas de `+9,82%` (`3.184,50` → `3.497,21 req/s`), apesar de 3x mais VUs. Isso evidencia que a aplicação atingiu o platô de saturação devido a dois fatores arquiteturais:
   - Event loop single-thread do Node.js processando serialização JSON, validação DTO e loop de slots em cada requisição;
   - Pool de conexões MySQL limitado a `10` conexões (`DB_POOL_LIMIT=10`), gerando fila de espera interna quando `30` VUs consultam o banco simultaneamente.

### Melhorias Propostas para Desempenho
1. **Índice composto no MySQL**: Criar índice em `appointments (status, scheduledAt, endsAt)` para evitar *table scan* à medida que a tabela crescer.
2. **Cache de leitura com invalidação**: Cachear a resposta de `GET /appointments/availability` por `(serviceId, date)` em memória/Redis, invalidando apenas quando houver `POST /appointments` ou `PATCH /appointments/:id/cancel` naquela data.
3. **Dimensionamento do pool e escalonamento horizontal**: Ajustar `DB_POOL_LIMIT` conforme o número de VUs esperados e executar múltiplas réplicas da API atrás de um balanceador de carga (ou *cluster mode*) para aproveitar múltiplos núcleos de CPU.
