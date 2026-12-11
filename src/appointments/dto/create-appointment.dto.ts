import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsNotEmpty,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { SWAGGER_EXAMPLES } from '../../services/services.seed';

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
    example: SWAGGER_EXAMPLES.serviceId,
    description: 'Identificador de um serviço previamente cadastrado (RN02)',
  })
  @IsUUID('4', { message: 'serviceId deve ser um UUID válido.' })
  serviceId: string;

  @ApiProperty({
    example: SWAGGER_EXAMPLES.scheduledAt,
    description: 'Data e hora do agendamento em formato ISO 8601 (RN03)',
  })
  @IsDateString({}, { message: 'scheduledAt deve ser uma data ISO 8601 válida.' })
  scheduledAt: string;
}
