import { Controller, Get, HttpStatus, Inject, Res } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { InjectDataSource } from '@nestjs/typeorm';
import type { Response } from 'express';
import { DataSource } from 'typeorm';
import { Kafka } from 'kafkajs';
import { KAFKA_CLIENT } from '../kafka/kafka-producer.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @Inject(KAFKA_CLIENT) private readonly kafka: Kafka,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Health check',
    description: 'Checks application, database, and Kafka reachability.',
  })
  @ApiResponse({ status: 200, description: 'Healthy' })
  @ApiResponse({ status: 503, description: 'Degraded or down' })
  async check(@Res() res: Response): Promise<void> {
    const database = await this.checkDatabase();
    const kafka = await this.checkKafka();
    const status =
      database.status === 'up' && kafka.status === 'up' ? 'ok' : 'degraded';
    res
      .status(status === 'ok' ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE)
      .json({
        status,
        checks: { database, kafka },
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
      });
  }

  @Get('ready')
  @ApiOperation({
    summary: 'Readiness check',
    description: 'Verifies database and Kafka connectivity.',
  })
  @ApiResponse({ status: 200, description: 'Ready' })
  @ApiResponse({ status: 503, description: 'Not ready' })
  async ready(@Res() res: Response): Promise<void> {
    const database = await this.checkDatabase();
    const kafka = await this.checkKafka();
    const status =
      database.status === 'up' && kafka.status === 'up' ? 'ready' : 'not ready';
    res
      .status(
        status === 'ready' ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE,
      )
      .json({
        status,
        checks: { database, kafka },
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
      });
  }

  @Get('live')
  @ApiOperation({
    summary: 'Liveness check',
    description: 'Verifies the application process is running.',
  })
  @ApiResponse({ status: 200, description: 'Live' })
  async live(): Promise<{
    status: 'alive';
    uptime: number;
    timestamp: string;
  }> {
    return {
      status: 'alive',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    };
  }

  private async checkDatabase(): Promise<{
    status: 'up' | 'down';
    latencyMs: number;
  }> {
    const startedAt = Date.now();
    try {
      await this.dataSource.query('SELECT 1');
      return { status: 'up', latencyMs: Date.now() - startedAt };
    } catch {
      return { status: 'down', latencyMs: Date.now() - startedAt };
    }
  }

  private async checkKafka(): Promise<{
    status: 'up' | 'down';
    latencyMs: number;
  }> {
    const startedAt = Date.now();
    const admin = this.kafka.admin();
    try {
      await admin.connect();
      await admin.listTopics();
      return { status: 'up', latencyMs: Date.now() - startedAt };
    } catch {
      return { status: 'down', latencyMs: Date.now() - startedAt };
    } finally {
      await admin.disconnect().catch(() => undefined);
    }
  }
}
