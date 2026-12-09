import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { Appointment } from '../../src/appointments/entities/appointment.entity';
import { Service } from '../../src/services/entities/service.entity';

function getFutureDateString(daysAhead = 12): string {
  const date = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return date.toISOString().slice(0, 10);
}

describe('Desafio 2 - Fault Injection (Injeção de Falhas)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let appointmentRepo: Repository<Appointment>;
  let serviceRepo: Repository<Service>;
  let seedService: Service;

  beforeAll(async () => {
    process.env.DB_TYPE = 'sqljs';
    process.env.DB_TIMEOUT_MS = '80';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app, false);
    await app.init();

    dataSource = app.get(DataSource);
    appointmentRepo = app.get(getRepositoryToken(Appointment));
    serviceRepo = app.get(getRepositoryToken(Service));

    const services = await serviceRepo.find();
    seedService = services[0];
  });

  beforeEach(async () => {
    await appointmentRepo.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    delete process.env.DB_TIMEOUT_MS;
    if (app) {
      await app.close();
    }
  });

  it('Cenário 1 (RF02): Deve tratar falha de persistência durante criação de agendamento e manter consistência dos dados', async () => {
    const futureDate = getFutureDateString(12);
    const targetIso = `${futureDate}T11:00:00.000Z`;

    const originalTransaction = dataSource.transaction.bind(dataSource);
    jest
      .spyOn(dataSource, 'transaction')
      .mockImplementation(async (runInTransaction: any) => {
        return originalTransaction(async (manager) => {
          jest
            .spyOn(manager, 'save')
            .mockRejectedValueOnce(
              new QueryFailedError(
                'INSERT INTO appointments ...',
                [],
                new Error('ER_LOCK_DEADLOCK: Deadlock found when trying to get lock'),
              ),
            );
          return runInTransaction(manager);
        });
      });

    const response = await request(app.getHttpServer())
      .post('/appointments')
      .send({
        customerName: 'Cliente Falha Persistência',
        customerContact: 'falha@example.com',
        serviceId: seedService.id,
        scheduledAt: targetIso,
      });

    // Resposta tratada pelo AllExceptionsFilter sem vazar stack trace ou SQL
    expect(response.status).toBe(503);
    expect(response.body).toMatchObject({
      statusCode: 503,
      error: 'Service Unavailable',
      message: 'Serviço temporariamente indisponível ao acessar a base de dados.',
    });
    expect(JSON.stringify(response.body)).not.toContain('INSERT INTO');

    // Consistência: nenhum registro parcial foi persistido (RN07) e o horário segue livre
    const appointmentsRes = await request(app.getHttpServer())
      .get('/appointments')
      .expect(200);
    expect(appointmentsRes.body).toHaveLength(0);

    const availabilityRes = await request(app.getHttpServer())
      .get('/appointments/availability')
      .query({ serviceId: seedService.id, date: futureDate })
      .expect(200);
    expect(availabilityRes.body.availableSlots).toContain(targetIso);
  });

  it('Cenário 2 (RF05): Deve aplicar timeout controlado quando a consulta de disponibilidade sofrer atraso excessivo', async () => {
    const futureDate = getFutureDateString(12);

    const originalCreateQueryBuilder =
      appointmentRepo.createQueryBuilder.bind(appointmentRepo);

    jest
      .spyOn(appointmentRepo, 'createQueryBuilder')
      .mockImplementation((alias?: string) => {
        const qb = originalCreateQueryBuilder(alias);
        jest.spyOn(qb, 'getMany').mockImplementation(
          () =>
            new Promise((resolve) => {
              setTimeout(() => resolve([]), 250);
            }),
        );
        return qb;
      });

    const timeoutResponse = await request(app.getHttpServer())
      .get('/appointments/availability')
      .query({ serviceId: seedService.id, date: futureDate });

    expect(timeoutResponse.status).toBe(504);
    expect(timeoutResponse.body).toMatchObject({
      statusCode: 504,
      error: 'Gateway Timeout',
      message: 'Tempo limite excedido ao processar a solicitação.',
    });

    // Aguarda o timer mockado encerrar para não deixar handle aberto, e valida recuperação normal
    await new Promise((resolve) => setTimeout(resolve, 260));
    jest.restoreAllMocks();

    const recoveryResponse = await request(app.getHttpServer())
      .get('/appointments/availability')
      .query({ serviceId: seedService.id, date: futureDate });

    expect(recoveryResponse.status).toBe(200);
    expect(recoveryResponse.body.availableSlots.length).toBeGreaterThan(0);
  });

  it('Cenário 3 (RF05): Deve retornar 503 quando houver erro de conexão com o banco ao consultar serviço na disponibilidade', async () => {
    const futureDate = getFutureDateString(12);
    const connError = Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:3306'), {
      code: 'ECONNREFUSED',
    });

    jest.spyOn(serviceRepo, 'findOne').mockRejectedValueOnce(connError);

    const response = await request(app.getHttpServer())
      .get('/appointments/availability')
      .query({ serviceId: seedService.id, date: futureDate });

    expect(response.status).toBe(503);
    expect(response.body).toMatchObject({
      statusCode: 503,
      error: 'Service Unavailable',
    });
    expect(JSON.stringify(response.body)).not.toContain('127.0.0.1:3306');
  });
});
