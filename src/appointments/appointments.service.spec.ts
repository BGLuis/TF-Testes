import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Service } from '../services/entities/service.entity';
import { AppointmentsService } from './appointments.service';
import { Appointment, AppointmentStatus } from './entities/appointment.entity';

describe('AppointmentsService (Unit)', () => {
  let service: AppointmentsService;
  const mockAppointmentRepo = {
    findOne: jest.fn(),
    save: jest.fn(),
    createQueryBuilder: jest.fn(),
  };
  const mockServiceRepo = {
    findOne: jest.fn(),
  };
  const mockDataSource = {
    transaction: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        AppointmentsService,
        { provide: getRepositoryToken(Appointment), useValue: mockAppointmentRepo },
        { provide: getRepositoryToken(Service), useValue: mockServiceRepo },
        { provide: DataSource, useValue: mockDataSource },
      ],
    }).compile();

    service = moduleRef.get(AppointmentsService);
  });

  it('deve rejeitar agendamento para data no passado (RN03)', async () => {
    await expect(
      service.create({
        customerName: 'Teste',
        customerContact: '11999999999',
        serviceId: '550e8400-e29b-41d4-a716-446655440000',
        scheduledAt: '2020-05-01T10:00:00.000Z',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(mockDataSource.transaction).not.toHaveBeenCalled();
  });

  it('deve lançar NotFoundException ao cancelar agendamento inexistente (RN05)', async () => {
    mockAppointmentRepo.findOne.mockResolvedValueOnce(null);

    await expect(
      service.cancel('550e8400-e29b-41d4-a716-446655440000'),
    ).rejects.toThrow(NotFoundException);
  });

  it('deve lançar ConflictException ao tentar cancelar agendamento já cancelado (RN05)', async () => {
    mockAppointmentRepo.findOne.mockResolvedValueOnce({
      id: '550e8400-e29b-41d4-a716-446655440000',
      status: AppointmentStatus.CANCELLED,
    });

    await expect(
      service.cancel('550e8400-e29b-41d4-a716-446655440000'),
    ).rejects.toThrow(ConflictException);
  });
});
