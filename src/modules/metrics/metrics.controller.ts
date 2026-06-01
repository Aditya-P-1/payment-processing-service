import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Transaction } from '../../database/entities/transaction.entity';
import { TransactionStatus } from '../transactions/transaction-status.enum';
import { Throttle } from '@nestjs/throttler';

@ApiTags('Metrics')
@Controller('metrics')
export class MetricsController {
  constructor(
    @InjectRepository(Transaction)
    private readonly transactions: Repository<Transaction>,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Get metrics',
    description: 'Computes payment metrics from database aggregations.',
  })
  @ApiResponse({ status: 200, description: 'Metrics returned' })
  async getMetrics() {
    const [total, captured, last24h, last24hCaptured, grouped] =
      await Promise.all([
        this.transactions.count(),
        this.transactions.count({
          where: { status: TransactionStatus.CAPTURED },
        }),
        this.transactions
          .createQueryBuilder('t')
          .where('t."created_at" >= now() - interval \'24 hours\'')
          .getCount(),
        this.transactions
          .createQueryBuilder('t')
          .where('t.status = :status', { status: TransactionStatus.CAPTURED })
          .andWhere('t."created_at" >= now() - interval \'24 hours\'')
          .getCount(),
        this.transactions
          .createQueryBuilder('t')
          .select('t.status', 'status')
          .addSelect('COUNT(*)', 'count')
          .groupBy('t.status')
          .getRawMany<{ status: TransactionStatus; count: string }>(),
      ]);
    const byStatus = Object.values(TransactionStatus).reduce<
      Record<TransactionStatus, number>
    >(
      (acc, status) => {
        acc[status] = Number(
          grouped.find((row) => row.status === status)?.count ?? 0,
        );
        return acc;
      },
      {} as Record<TransactionStatus, number>,
    );
    return {
      success: true,
      data: {
        totalTransactions: total,
        byStatus,
        successRate: total === 0 ? 0 : captured / total,
        averageResponseTimeMs: 0,
        last24hTransactions: last24h,
        last24hSuccessRate: last24h === 0 ? 0 : last24hCaptured / last24h,
        generatedAt: new Date().toISOString(),
      },
    };
  }
}
