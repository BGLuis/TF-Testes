import type { Service } from './entities/service.entity';

/**
 * IDs fixos (UUID v4 válidos) dos serviços semeados no startup.
 * Fixos para que os exemplos do Swagger possam ser executados diretamente.
 */
export const SEED_SERVICE_IDS = {
  corteDeCabelo: '11111111-1111-4111-8111-111111111111',
  barbaCompleta: '22222222-2222-4222-8222-222222222222',
  consultoriaDeImagem: '33333333-3333-4333-8333-333333333333',
} as const;

export const DEFAULT_SERVICES: Service[] = [
  {
    id: SEED_SERVICE_IDS.corteDeCabelo,
    name: 'Corte de Cabelo',
    description: 'Corte tradicional com lavagem e finalização.',
    price: 60.0,
    durationMinutes: 30,
    active: true,
  },
  {
    id: SEED_SERVICE_IDS.barbaCompleta,
    name: 'Barba Completa',
    description: 'Aparagem e hidratação de barba com toalha quente.',
    price: 45.0,
    durationMinutes: 30,
    active: true,
  },
  {
    id: SEED_SERVICE_IDS.consultoriaDeImagem,
    name: 'Consultoria de Imagem',
    description: 'Atendimento personalizado de estilo e visagismo.',
    price: 120.0,
    durationMinutes: 60,
    active: true,
  },
];

/**
 * Valores usados nos exemplos do Swagger ("Try it out" executa sem edição).
 * A data é distante no futuro para não violar a RN03 (sem datas passadas)
 * e o horário cai dentro do expediente (09:00–18:00 UTC).
 */
export const SWAGGER_EXAMPLES = {
  serviceId: SEED_SERVICE_IDS.corteDeCabelo,
  date: '2030-01-15',
  scheduledAt: '2030-01-15T14:00:00.000Z',
  endsAt: '2030-01-15T14:30:00.000Z',
} as const;
