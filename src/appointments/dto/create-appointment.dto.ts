import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsNotEmpty,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class CreateAppointmentDto {
  @ApiProperty({
    example: 'Maria Silva',
    description: 'Nome completo do cliente (RN01)',
  })
  @IsString()
  @IsNotEmpty({ message: 'O nome do cliente é obrigatório.' })
  @MaxLength(120)
  customerName: string;

  @ApiProperty({
    example: '(11) 99999-0000',
    description: 'Telefone ou e-mail de contato do cliente (RN01)',
  })
  @IsString()
  @IsNotEmpty({ message: 'O contato do cliente é obrigatório.' })
  @MaxLength(120)
  customerContact: string;

  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: 'Identificador de um serviço previamente cadastrado (RN02)',
  })
  @IsUUID('4', { message: 'serviceId deve ser um UUID válido.' })
  serviceId: string;

  @ApiProperty({
    example: '2026-12-20T14:00:00.000Z',
    description: 'Data e hora do agendamento em formato ISO 8601 (RN03)',
  })
  @IsDateString({}, { message: 'scheduledAt deve ser uma data ISO 8601 válida.' })
  scheduledAt: string;
}
