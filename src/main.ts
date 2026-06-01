import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { Logger as PinoLogger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';
import { correlationIdMiddleware } from './common/middleware/correlation-id.middleware';
import { validationPipe } from './common/pipes/validation.pipe';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const configService = app.get(ConfigService);
  const logger = new Logger('Bootstrap');
  app.useLogger(app.get(PinoLogger));
  app.setGlobalPrefix('api/v1');
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(correlationIdMiddleware);
  app.useGlobalPipes(validationPipe);
  app.useGlobalFilters(new GlobalExceptionFilter());
  app.enableCors({
    origin:
      process.env.NODE_ENV === 'production'
        ? process.env.ALLOWED_ORIGINS?.split(',')
        : '*',
  });
  if (process.env.NODE_ENV !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Payment Provider API')
      .setVersion('1.0')
      .setDescription('PCI-DSS compliant payment processing backend')
      .addBearerAuth()
      .addTag('Auth', 'Registration and authentication')
      .addTag('Cards', 'Card management and tokenization')
      .addTag('Payments', 'Payment processing')
      .addTag('Transactions', 'Transaction history and state')
      .addTag('Metrics', 'System metrics')
      .addTag('Health', 'System health')
      .build();
    SwaggerModule.setup(
      'api/docs',
      app,
      SwaggerModule.createDocument(app, swaggerConfig),
    );
  }
  app.enableShutdownHooks();
  const port = configService.get<number>('app.port') ?? 3000;
  await app.listen(port);
  logger.log(`Application running on port ${port}`);
}

void bootstrap();
