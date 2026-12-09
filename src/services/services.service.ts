import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Service } from './entities/service.entity';

const DEFAULT_SERVICES: Array<Omit<Service, 'id'>> = [
  {
    name: 'Corte de Cabelo',
    description: 'Corte tradicional com lavagem e finalização.',
    price: 60.0,
    durationMinutes: 30,
    active: true,
  },
  {
    name: 'Barba Completa',
    description: 'Aparagem e hidratação de barba com toalha quente.',
    price: 45.0,
    durationMinutes: 30,
    active: true,
  },
  {
    name: 'Consultoria de Imagem',
    description: 'Atendimento personalizado de estilo e visagismo.',
    price: 120.0,
    durationMinutes: 60,
    active: true,
  },
];

@Injectable()
export class ServicesService implements OnModuleInit {
  private readonly logger = new Logger(ServicesService.name);

  constructor(
    @InjectRepository(Service)
    private readonly serviceRepository: Repository<Service>,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.seedIfEmpty();
  }

  async seedIfEmpty(): Promise<void> {
    try {
      const existingCount = await this.serviceRepository.count();
      if (existingCount > 0) {
        return;
      }
      const entities = DEFAULT_SERVICES.map((item) =>
        this.serviceRepository.create(item),
      );
      await this.serviceRepository.save(entities);
      this.logger.log(`Seed inicial concluído com ${entities.length} serviços.`);
    } catch (error) {
      this.logger.warn(
        `Seed automático ignorado ou falhou: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async findAll(): Promise<Service[]> {
    return this.serviceRepository.find({
      where: { active: true },
      order: { name: 'ASC' },
    });
  }
}
