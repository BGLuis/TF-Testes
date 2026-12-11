import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { Service } from '../../services/entities/service.entity';
import { SWAGGER_EXAMPLES } from '../../services/services.seed';

export enum AppointmentStatus {
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
}

@Entity('appointments')
export class Appointment {
  @ApiProperty({ example: '8a6f2e10-9c4b-4c56-9a3f-1234567890ab' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'Maria Silva' })
  @Column({ type: 'varchar', length: 120 })
  customerName: string;

  @ApiProperty({ example: '(11) 99999-0000' })
  @Column({ type: 'varchar', length: 120 })
  customerContact: string;

  @ApiProperty({ example: SWAGGER_EXAMPLES.serviceId })
  @Column({ type: 'varchar', length: 36 })
  serviceId: string;

  @ManyToOne(() => Service, { eager: false })
  @JoinColumn({ name: 'serviceId' })
  service?: Service;

  @ApiProperty({ example: SWAGGER_EXAMPLES.scheduledAt })
  @Column({ type: 'datetime' })
  scheduledAt: Date;

  @ApiProperty({ example: SWAGGER_EXAMPLES.endsAt })
  @Column({ type: 'datetime' })
  endsAt: Date;

  @ApiProperty({ enum: AppointmentStatus, example: AppointmentStatus.CONFIRMED })
  @Column({
    type: 'varchar',
    length: 20,
    default: AppointmentStatus.CONFIRMED,
  })
  status: AppointmentStatus;

  @ApiProperty()
  @CreateDateColumn()
  createdAt: Date;
}
