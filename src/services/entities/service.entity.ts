import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';

const numericTransformer = {
  to: (value: number) => value,
  from: (value: string | number) => Number(value),
};

@Entity('services')
export class Service {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'Corte de Cabelo' })
  @Column({ type: 'varchar', length: 120 })
  name: string;

  @ApiProperty({ example: 'Corte masculino ou feminino com finalização.' })
  @Column({ type: 'text' })
  description: string;

  @ApiProperty({ example: 60.0 })
  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    transformer: numericTransformer,
  })
  price: number;

  @ApiProperty({ example: 30, description: 'Duração do serviço em minutos' })
  @Column({ type: 'int' })
  durationMinutes: number;

  @ApiProperty({ example: true })
  @Column({ type: 'boolean', default: true })
  active: boolean;
}
