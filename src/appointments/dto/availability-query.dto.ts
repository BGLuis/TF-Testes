import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsUUID, Matches } from 'class-validator';
import { AppointmentStatus } from '../entities/appointment.entity';

export class AvailabilityQueryDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: 'UUID do serviço desejado',
  })
  @IsUUID('4', { message: 'serviceId deve ser um UUID válido.' })
  serviceId: string;

  @ApiProperty({
    example: '2026-12-20',
    description: 'Data da consulta no formato YYYY-MM-DD',
  })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date deve estar no formato YYYY-MM-DD.',
  })
  date: string;
}

export class ListAppointmentsQueryDto {
  @ApiPropertyOptional({
    example: '2026-12-20',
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
