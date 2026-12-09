import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';

export function configureApp(app: INestApplication, enableSwagger = true): void {
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalFilters(new AllExceptionsFilter());

  if (enableSwagger) {
    const config = new DocumentBuilder()
      .setTitle('AgendaFácil API')
      .setDescription(
        'API REST simplificada para gerenciamento de agendamentos de serviços — Trabalho Final de Teste de Software.',
      )
      .setVersion('1.0.0')
      .addTag('Services', 'Consulta de serviços disponíveis (RF01)')
      .addTag('Appointments', 'Agendamentos, cancelamentos e disponibilidade (RF02–RF05)')
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('docs', app, document);
  }
}
