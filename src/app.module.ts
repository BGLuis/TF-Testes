import { Module } from '@nestjs/common';
import { TypeOrmModule, TypeOrmModuleOptions } from '@nestjs/typeorm';
import { AppointmentsModule } from './appointments/appointments.module';
import { Appointment } from './appointments/entities/appointment.entity';
import { Service } from './services/entities/service.entity';
import { ServicesModule } from './services/services.module';

export function buildTypeOrmOptions(): TypeOrmModuleOptions {
  const dbType = process.env.DB_TYPE ?? 'mysql';

  if (dbType === 'sqljs') {
    return {
      type: 'sqljs',
      autoSave: false,
      entities: [Service, Appointment],
      synchronize: true,
    };
  }

  return {
    type: 'mysql',
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 3306),
    username: process.env.DB_USERNAME ?? 'agendafacil',
    password: process.env.DB_PASSWORD ?? 'agendafacil_pass',
    database: process.env.DB_DATABASE ?? 'agendafacil',
    entities: [Service, Appointment],
    synchronize: true,
    extra: {
      connectionLimit: Number(process.env.DB_POOL_LIMIT ?? 10),
    },
  };
}

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => buildTypeOrmOptions(),
    }),
    ServicesModule,
    AppointmentsModule,
  ],
})
export class AppModule {}
