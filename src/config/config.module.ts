import { Module } from '@nestjs/common';
import { ConfigModule as NestConfigModule } from '@nestjs/config';
import * as Joi from 'joi';
import { appConfig } from './app.config';
import { databaseConfig } from './database.config';
import { kafkaConfig } from './kafka.config';

@Module({
  imports: [
    NestConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig, databaseConfig, kafkaConfig],
      validationSchema: Joi.object({
        NODE_ENV: Joi.string()
          .valid('development', 'test', 'production')
          .required(),
        PORT: Joi.number().port().default(3000),
        DATABASE_HOST: Joi.string().required(),
        DATABASE_PORT: Joi.number().port().required(),
        DATABASE_USER: Joi.string().required(),
        DATABASE_PASSWORD: Joi.string().allow('').optional(),
        DATABASE_NAME: Joi.string().required(),
        KAFKA_BROKERS: Joi.string().required(),
        KAFKA_CLIENT_ID: Joi.string().default('payment-provider'),
        KAFKA_GROUP_ID: Joi.string().default('payment-provider-group'),
        KAFKA_SSL: Joi.boolean().default(false),
        KAFKA_CONNECTION_TIMEOUT: Joi.number()
          .integer()
          .positive()
          .default(3000),
        KAFKA_REQUEST_TIMEOUT: Joi.number().integer().positive().default(30000),
        JWT_SECRET: Joi.string().min(32).required(),
        JWT_EXPIRES_IN: Joi.string().default('15m'),
        ENCRYPTION_KEY: Joi.string().hex().length(64).required(),
        THROTTLE_TTL: Joi.number().integer().positive().default(60000),
        THROTTLE_LIMIT: Joi.number().integer().positive().default(100),
      }),
    }),
  ],
})
export class ConfigModule {}
