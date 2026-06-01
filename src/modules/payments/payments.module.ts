import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Transaction } from '../../database/entities/transaction.entity';
import { BankModule } from '../bank/bank.module';
import { CardsModule } from '../cards/cards.module';
import { TransactionsModule } from '../transactions/transactions.module';
import { IdempotencyInterceptor } from '../../common/interceptors/idempotency.interceptor';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { RetryService } from './retry.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Transaction]),
    CardsModule,
    BankModule,
    TransactionsModule,
  ],
  controllers: [PaymentsController],
  providers: [PaymentsService, RetryService, IdempotencyInterceptor],
})
export class PaymentsModule {}
