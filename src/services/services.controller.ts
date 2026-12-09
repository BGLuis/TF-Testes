import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Service } from './entities/service.entity';
import { ServicesService } from './services.service';

@ApiTags('Services')
@Controller('services')
export class ServicesController {
  constructor(private readonly servicesService: ServicesService) {}

  @Get()
  @ApiOperation({ summary: 'Listar serviços disponíveis (RF01)' })
  @ApiOkResponse({
    description: 'Lista de serviços ativos disponíveis para agendamento.',
    type: [Service],
  })
  findAll(): Promise<Service[]> {
    return this.servicesService.findAll();
  }
}
