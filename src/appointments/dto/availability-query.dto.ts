import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsUUID, Matches } from 'class-validator';
import { AppointmentStatus } from '../entities/appointment.entity';
import { SWAGGER_EXAMPLES } from '../../services/services.seed';

export class AvailabilityQueryDto {
  @ApiProperty({
    example: SWAGGER_EXAMPLES.serviceId,
    description: 'UUID do serviço desejado (exemplo: Corte de Cabelo, semeado no startup)',
  })
  @IsUUID('4', { message: 'serviceId deve ser um UUID válido.' })
  serviceId: string;

  @ApiProperty({
    example: SWAGGER_EXAMPLES.date,
    description: 'Data da consulta no formato YYYY-MM-DD',
  })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date deve estar no formato YYYY-MM-DD.',
  })
  date: string;
}

export class ListAppointmentsQueryDto {
  @ApiPropertyOptional({
    example: SWAGGER_EXAMPLES.date,
    description: 'Filtrar agendamentos pela data (YYYY-MM-DD)',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date deve estar no formato YYYY-MM-DD.',
  })
  date?: string;

  @ApiPropertyOptional({
    enum: AppointmentStatus,
    description: 'Filtrar por status do agendamento',
  })
  @IsOptional()
  @IsEnum(AppointmentStatus)
  status?: AppointmentStatus;
}
