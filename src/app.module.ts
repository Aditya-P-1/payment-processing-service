import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoggerModule } from 'nestjs-pino';
import { ConfigModule } from './config/config.module';
import { UserOrIpThrottlerGuard } from './common/guards/user-or-ip-throttler.guard';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { databaseConfig } from './config/database.config';
import { CardToken } from './database/entities/card-token.entity';
import { Card } from './database/entities/card.entity';
import { TransactionEvent } from './database/entities/transaction-event.entity';
import { Transaction } from './database/entities/transaction.entity';
import { User } from './database/entities/user.entity';
import { AuthModule } from './modules/auth/auth.module';
import { CardsModule } from './modules/cards/cards.module';
import { HealthModule } from './modules/health/health.module';
import { KafkaModule } from './modules/kafka/kafka.module';
import { MetricsModule } from './modules/metrics/metrics.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { TransactionsModule } from './modules/transactions/transactions.module';
import { UsersModule } from './modules/users/users.module';
import { SnakeNamingStrategy } from 'typeorm-naming-strategies';

@Module({
  imports: [
    ConfigModule,
    LoggerModule.forRoot({
      pinoHttp: {
        name: 'payment-provider',
        level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
        transport:
          process.env.NODE_ENV === 'production'
            ? undefined
            : { target: 'pino-pretty', options: { singleLine: true } },
      },
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        ...databaseConfig(),
        host: config.get<string>('database.host'),
        port: config.get<number>('database.port'),
        username: config.get<string>('database.username'),
        password: config.get<string>('database.password'),
        database: config.get<string>('database.database'),
        entities: [User, Card, CardToken, Transaction, TransactionEvent],
        synchronize: process.env.NODE_ENV !== 'production',
        namingStrategy: new SnakeNamingStrategy(),
      }),
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        throttlers: [
          {
            name: 'global',
            ttl: config.get<number>('app.throttleTtl', 30000),
            limit: config.get<number>('app.throttleLimit', 50),
          },
          { name: 'auth',         ttl: 60000, limit: 10  },
          { name: 'bank',         ttl: 60000, limit: 10 },
          { name: 'cards',        ttl: 60000, limit: 10  },  // ← now exists!
          { name: 'health',       ttl: 60000, limit: 60 },
          { name: 'kafka',        ttl: 60000, limit: 30 },
          { name: 'metrics',      ttl: 60000, limit: 20 },
          { name: 'payments',     ttl: 60000, limit: 5  },
          { name: 'transactions', ttl: 60000, limit: 15 },
          { name: 'users',        ttl: 60000, limit: 20 },
        ],
      }),
    }),
    UsersModule,
    AuthModule,
    KafkaModule,
    CardsModule,
    PaymentsModule,
    TransactionsModule,
    MetricsModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: UserOrIpThrottlerGuard },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
  ],
})
export class AppModule {}
