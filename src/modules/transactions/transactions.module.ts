import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TransactionEvent } from '../../database/entities/transaction-event.entity';
import { Transaction } from '../../database/entities/transaction.entity';
import { TransactionStateMachine } from './transaction-state-machine';
import { TransactionsController } from './transactions.controller';
import { TransactionsService } from './transactions.service';

@Module({
  imports: [TypeOrmModule.forFeature([Transaction, TransactionEvent])],
  controllers: [TransactionsController],
  providers: [TransactionsService, TransactionStateMachine],
  exports: [TransactionStateMachine],
})
export class TransactionsModule {}
