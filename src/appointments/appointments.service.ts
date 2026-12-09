import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Service } from '../services/entities/service.entity';
import {
  AvailabilityQueryDto,
  ListAppointmentsQueryDto,
} from './dto/availability-query.dto';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import {
  Appointment,
  AppointmentStatus,
} from './entities/appointment.entity';

const WORKDAY_START_HOUR_UTC = 9;
const WORKDAY_END_HOUR_UTC = 18;
const SLOT_STEP_MINUTES = 30;

export interface AvailabilityResponse {
  serviceId: string;
  serviceName: string;
  durationMinutes: number;
  date: string;
  availableSlots: string[];
  occupiedSlots: string[];
}

@Injectable()
export class AppointmentsService {
  private readonly timeoutMs: number;

  constructor(
    @InjectRepository(Appointment)
    private readonly appointmentRepository: Repository<Appointment>,
    @InjectRepository(Service)
    private readonly serviceRepository: Repository<Service>,
    private readonly dataSource: DataSource,
  ) {
    const parsedTimeout = Number(process.env.DB_TIMEOUT_MS);
    this.timeoutMs =
      Number.isFinite(parsedTimeout) && parsedTimeout > 0 ? parsedTimeout : 5000;
  }

  async create(dto: CreateAppointmentDto): Promise<Appointment> {
    const scheduledAt = new Date(dto.scheduledAt);
    if (Number.isNaN(scheduledAt.getTime())) {
      throw new BadRequestException('Data e horário inválidos.');
    }

    // RN03: não permitir agendamentos para datas/horários passados
    if (scheduledAt.getTime() <= Date.now()) {
      throw new BadRequestException(
        'Não é permitido realizar agendamentos para datas ou horários passados.',
      );
    }

    // RN07: confirmação só acontece após todas as validações dentro da transação
    return this.dataSource.transaction(async (manager) => {
      // RN02: somente serviços cadastrados e ativos podem ser agendados
      const service = await manager.findOne(Service, {
        where: { id: dto.serviceId, active: true },
      });
      if (!service) {
        throw new NotFoundException('Serviço não encontrado ou inativo.');
      }

      const endsAt = new Date(
        scheduledAt.getTime() + service.durationMinutes * 60_000,
      );

      // RN04: impedir conflito entre agendamentos ativos considerando a duração do serviço
      const conflictingCount = await manager
        .createQueryBuilder(Appointment, 'appointment')
        .where('appointment.status = :status', {
          status: AppointmentStatus.CONFIRMED,
        })
        .andWhere('appointment.scheduledAt < :endsAt', { endsAt })
        .andWhere('appointment.endsAt > :scheduledAt', { scheduledAt })
        .getCount();

      if (conflictingCount > 0) {
        throw new ConflictException(
          'O horário solicitado não está disponível.',
        );
      }

      const appointment = manager.create(Appointment, {
        customerName: dto.customerName.trim(),
        customerContact: dto.customerContact.trim(),
        serviceId: service.id,
        scheduledAt,
        endsAt,
        status: AppointmentStatus.CONFIRMED,
      });

      return manager.save(Appointment, appointment);
    });
  }

  async findAll(query: ListAppointmentsQueryDto = {}): Promise<Appointment[]> {
    const qb = this.appointmentRepository
      .createQueryBuilder('appointment')
      .leftJoinAndSelect('appointment.service', 'service')
      .orderBy('appointment.scheduledAt', 'ASC');

    if (query.status) {
      qb.andWhere('appointment.status = :status', { status: query.status });
    }

    if (query.date) {
      const { dayStart, dayEnd } = this.parseUtcDayBounds(query.date);
      qb.andWhere('appointment.scheduledAt >= :dayStart', { dayStart }).andWhere(
        'appointment.scheduledAt <= :dayEnd',
        { dayEnd },
      );
    }

    return qb.getMany();
  }

  async findOne(id: string): Promise<Appointment> {
    const appointment = await this.appointmentRepository.findOne({
      where: { id },
      relations: ['service'],
    });

    if (!appointment) {
      throw new NotFoundException('Agendamento não encontrado.');
    }

    return appointment;
  }

  async cancel(id: string): Promise<Appointment> {
    const appointment = await this.findOne(id);

    // RN05: apenas agendamentos existentes e ainda não cancelados podem ser cancelados
    if (appointment.status === AppointmentStatus.CANCELLED) {
      throw new ConflictException('Este agendamento já foi cancelado.');
    }

    // RN06: alterar status para CANCELLED libera o horário para novas solicitações
    appointment.status = AppointmentStatus.CANCELLED;
    return this.appointmentRepository.save(appointment);
  }

  async getAvailability(
    query: AvailabilityQueryDto,
  ): Promise<AvailabilityResponse> {
    const service = await this.withTimeout(
      this.serviceRepository.findOne({
        where: { id: query.serviceId, active: true },
      }),
      this.timeoutMs,
    );

    if (!service) {
      throw new NotFoundException('Serviço não encontrado ou inativo.');
    }

    const workStart = new Date(
      `${query.date}T${String(WORKDAY_START_HOUR_UTC).padStart(2, '0')}:00:00.000Z`,
    );
    const workEnd = new Date(
      `${query.date}T${String(WORKDAY_END_HOUR_UTC).padStart(2, '0')}:00:00.000Z`,
    );

    if (Number.isNaN(workStart.getTime())) {
      throw new BadRequestException('Data inválida.');
    }

    const activeAppointments = await this.withTimeout(
      this.appointmentRepository
        .createQueryBuilder('appointment')
        .where('appointment.status = :status', {
          status: AppointmentStatus.CONFIRMED,
        })
        .andWhere('appointment.scheduledAt < :workEnd', { workEnd })
        .andWhere('appointment.endsAt > :workStart', { workStart })
        .getMany(),
      this.timeoutMs,
    );

    const availableSlots: string[] = [];
    const occupiedSlots: string[] = [];
    const nowMs = Date.now();
    const durationMs = service.durationMinutes * 60_000;
    const stepMs = SLOT_STEP_MINUTES * 60_000;

    for (
      let slotStartMs = workStart.getTime();
      slotStartMs + durationMs <= workEnd.getTime();
      slotStartMs += stepMs
    ) {
      const slotEndMs = slotStartMs + durationMs;
      const slotIso = new Date(slotStartMs).toISOString();

      const hasConflict = activeAppointments.some((existing) => {
        const existingStart = new Date(existing.scheduledAt).getTime();
        const existingEnd = new Date(existing.endsAt).getTime();
        return existingStart < slotEndMs && existingEnd > slotStartMs;
      });

      if (hasConflict || slotStartMs <= nowMs) {
        occupiedSlots.push(slotIso);
      } else {
        availableSlots.push(slotIso);
      }
    }

    return {
      serviceId: service.id,
      serviceName: service.name,
      durationMinutes: service.durationMinutes,
      date: query.date,
      availableSlots,
      occupiedSlots,
    };
  }

  private parseUtcDayBounds(date: string): { dayStart: Date; dayEnd: Date } {
    const dayStart = new Date(`${date}T00:00:00.000Z`);
    const dayEnd = new Date(`${date}T23:59:59.999Z`);
    if (Number.isNaN(dayStart.getTime())) {
      throw new BadRequestException('Data inválida.');
    }
    return { dayStart, dayEnd };
  }

  private async withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
    let timer: NodeJS.Timeout | undefined;
    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          const err = new Error(
            `Operação excedeu o tempo limite de ${ms}ms.`,
          );
          err.name = 'TimeoutError';
          reject(err);
        }, ms);
      });
      return await Promise.race([promise, timeoutPromise]);
    } finally {
      if (timer) {
        clearTimeout(timer);
      }
    }
  }
}
