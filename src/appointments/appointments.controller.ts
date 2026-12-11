import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import {
  AppointmentsService,
  AvailabilityResponse,
} from './appointments.service';
import {
  AvailabilityQueryDto,
  ListAppointmentsQueryDto,
} from './dto/availability-query.dto';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { Appointment } from './entities/appointment.entity';

@ApiTags('Appointments')
@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly appointmentsService: AppointmentsService) {}

  @Post()
  @ApiOperation({ summary: 'Realizar um novo agendamento (RF02)' })
  @ApiCreatedResponse({
    description: 'Agendamento criado e confirmado com sucesso.',
    type: Appointment,
  })
  @ApiBadRequestResponse({
    description: 'Dados inválidos ou data no passado (RN01, RN03).',
  })
  @ApiNotFoundResponse({
    description: 'Serviço não encontrado (RN02).',
  })
  @ApiConflictResponse({
    description: 'Conflito com outro agendamento ativo no horário (RN04).',
  })
  create(@Body() dto: CreateAppointmentDto): Promise<Appointment> {
    return this.appointmentsService.create(dto);
  }

  @Get('availability')
  @ApiOperation({
    summary: 'Verificar disponibilidade de horários para um serviço e data (RF05)',
  })
  @ApiOkResponse({
    description: 'Lista de horários disponíveis e ocupados.',
  })
  @ApiNotFoundResponse({
    description: 'Serviço não encontrado.',
  })
  getAvailability(
    @Query() query: AvailabilityQueryDto,
  ): Promise<AvailabilityResponse> {
    return this.appointmentsService.getAvailability(query);
  }

  @Get()
  @ApiOperation({ summary: 'Consultar agendamentos cadastrados (RF03)' })
  @ApiOkResponse({
    description: 'Lista de agendamentos.',
    type: [Appointment],
  })
  findAll(@Query() query: ListAppointmentsQueryDto): Promise<Appointment[]> {
    return this.appointmentsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consultar um agendamento específico por ID (RF03)' })
  @ApiOkResponse({
    description: 'Detalhes do agendamento.',
    type: Appointment,
  })
  @ApiNotFoundResponse({
    description: 'Agendamento não encontrado.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID do agendamento (copie o campo "id" retornado pelo POST /appointments)',
  })
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<Appointment> {
    return this.appointmentsService.findOne(id);
  }

  @Patch(':id/cancel')
  @ApiOperation({ summary: 'Cancelar um agendamento existente (RF04)' })
  @ApiOkResponse({
    description: 'Agendamento cancelado e horário liberado (RN05, RN06).',
    type: Appointment,
  })
  @ApiNotFoundResponse({
    description: 'Agendamento não encontrado.',
  })
  @ApiConflictResponse({
    description: 'Agendamento já estava cancelado (RN05).',
  })
  @ApiParam({
    name: 'id',
    description: 'ID do agendamento (copie o campo "id" retornado pelo POST /appointments)',
  })
  cancel(@Param('id', ParseUUIDPipe) id: string): Promise<Appointment> {
    return this.appointmentsService.cancel(id);
  }
}
