import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { defineFeature, loadFeature } from 'jest-cucumber';
import * as path from 'path';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { Appointment } from '../../src/appointments/entities/appointment.entity';
import { Service } from '../../src/services/entities/service.entity';

const feature = loadFeature(
  path.join(__dirname, 'features/appointments.feature'),
);

function getFutureDateString(daysAhead = 10): string {
  const date = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return date.toISOString().slice(0, 10);
}

defineFeature(feature, (test) => {
  let app: INestApplication;
  let dataSource: DataSource;
  let selectedService: Service;
  let futureDate: string;
  let createdAppointmentId: string;
  let lastResponse: request.Response;

  beforeAll(async () => {
    process.env.DB_TYPE = 'sqljs';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app, false);
    await app.init();

    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await dataSource.getRepository(Appointment).clear();
    futureDate = getFutureDateString(10);
    createdAppointmentId = '';
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  test('Realizar agendamento com sucesso em horário disponível', ({
    given,
    and,
    when,
    then,
  }) => {
    given('que existe um serviço cadastrado no sistema', async () => {
      const res = await request(app.getHttpServer()).get('/services').expect(200);
      expect(res.body.length).toBeGreaterThan(0);
      selectedService = res.body[0];
    });

    and('que o horário das 10:00 de uma data futura está disponível', async () => {
      const res = await request(app.getHttpServer())
        .get('/appointments/availability')
        .query({ serviceId: selectedService.id, date: futureDate })
        .expect(200);
      expect(res.body.availableSlots).toContain(`${futureDate}T10:00:00.000Z`);
    });

    when(
      'o cliente solicita um agendamento para esse serviço às 10:00',
      async () => {
        lastResponse = await request(app.getHttpServer())
          .post('/appointments')
          .send({
            customerName: 'Ana Paula',
            customerContact: '(11) 98888-1111',
            serviceId: selectedService.id,
            scheduledAt: `${futureDate}T10:00:00.000Z`,
          });
      },
    );

    then(
      /^o sistema deve confirmar o agendamento com status "(.*)"$/,
      (expectedStatus: string) => {
        expect(lastResponse.status).toBe(201);
        expect(lastResponse.body.status).toBe(expectedStatus);
        expect(lastResponse.body.id).toBeDefined();
      },
    );
  });

  test('Impedir agendamento em horário conflitante considerando a duração do serviço', ({
    given,
    and,
    when,
    then,
  }) => {
    given(
      'que existe um serviço de 60 minutos cadastrado no sistema',
      async () => {
        const res = await request(app.getHttpServer()).get('/services').expect(200);
        const service60 = res.body.find(
          (s: Service) => s.durationMinutes === 60,
        );
        expect(service60).toBeDefined();
        selectedService = service60;
      },
    );

    and(
      'que já existe um agendamento ativo às 14:00 para essa data futura',
      async () => {
        await request(app.getHttpServer())
          .post('/appointments')
          .send({
            customerName: 'Carlos Eduardo',
            customerContact: 'carlos@example.com',
            serviceId: selectedService.id,
            scheduledAt: `${futureDate}T14:00:00.000Z`,
          })
          .expect(201);
      },
    );

    when(
      'outro cliente solicita um agendamento às 14:30 na mesma data',
      async () => {
        lastResponse = await request(app.getHttpServer())
          .post('/appointments')
          .send({
            customerName: 'Beatriz Souza',
            customerContact: '(11) 97777-2222',
            serviceId: selectedService.id,
            scheduledAt: `${futureDate}T14:30:00.000Z`,
          });
      },
    );

    then('o sistema deve rejeitar a solicitação com conflito', () => {
      expect(lastResponse.status).toBe(409);
    });

    and('deve informar que o horário não está disponível', () => {
      expect(String(lastResponse.body.message)).toContain(
        'horário solicitado não está disponível',
      );
    });
  });

  test('Impedir agendamento em data passada', ({ given, when, then }) => {
    given('que existe um serviço cadastrado no sistema', async () => {
      const res = await request(app.getHttpServer()).get('/services').expect(200);
      selectedService = res.body[0];
    });

    when('o cliente solicita um agendamento para uma data passada', async () => {
      lastResponse = await request(app.getHttpServer())
        .post('/appointments')
        .send({
          customerName: 'João Pedro',
          customerContact: 'joao@example.com',
          serviceId: selectedService.id,
          scheduledAt: '2020-01-10T10:00:00.000Z',
        });
    });

    then('o sistema deve rejeitar a solicitação por data inválida', () => {
      expect(lastResponse.status).toBe(400);
      expect(String(lastResponse.body.message)).toContain('passados');
    });
  });

  test('Cancelar agendamento ativo e liberar o horário correspondente', ({
    given,
    and,
    when,
    then,
  }) => {
    given('que existe um serviço cadastrado no sistema', async () => {
      const res = await request(app.getHttpServer()).get('/services').expect(200);
      selectedService = res.body.find((s: Service) => s.durationMinutes === 30);
      expect(selectedService).toBeDefined();
    });

    and(
      'que existe um agendamento ativo às 16:00 de uma data futura',
      async () => {
        const res = await request(app.getHttpServer())
          .post('/appointments')
          .send({
            customerName: 'Lucas Lima',
            customerContact: '(11) 96666-3333',
            serviceId: selectedService.id,
            scheduledAt: `${futureDate}T16:00:00.000Z`,
          })
          .expect(201);
        createdAppointmentId = res.body.id;

        const availBefore = await request(app.getHttpServer())
          .get('/appointments/availability')
          .query({ serviceId: selectedService.id, date: futureDate })
          .expect(200);
        expect(availBefore.body.availableSlots).not.toContain(
          `${futureDate}T16:00:00.000Z`,
        );
      },
    );

    when('o cliente solicita o cancelamento desse agendamento', async () => {
      lastResponse = await request(app.getHttpServer()).patch(
        `/appointments/${createdAppointmentId}/cancel`,
      );
    });

    then(
      /^o sistema deve atualizar o status do agendamento para "(.*)"$/,
      (expectedStatus: string) => {
        expect(lastResponse.status).toBe(200);
        expect(lastResponse.body.status).toBe(expectedStatus);
      },
    );

    and(
      'o horário das 16:00 deve voltar a ficar disponível para um novo agendamento',
      async () => {
        const availAfter = await request(app.getHttpServer())
          .get('/appointments/availability')
          .query({ serviceId: selectedService.id, date: futureDate })
          .expect(200);
        expect(availAfter.body.availableSlots).toContain(
          `${futureDate}T16:00:00.000Z`,
        );

        const rebook = await request(app.getHttpServer())
          .post('/appointments')
          .send({
            customerName: 'Mariana Costa',
            customerContact: '(11) 95555-4444',
            serviceId: selectedService.id,
            scheduledAt: `${futureDate}T16:00:00.000Z`,
          });
        expect(rebook.status).toBe(201);
        expect(rebook.body.status).toBe('CONFIRMED');
      },
    );
  });
});
