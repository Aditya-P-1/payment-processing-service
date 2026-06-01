import {
  Inject,
  Injectable,
  Logger,
  OnApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kafka, Partitioners, Producer } from 'kafkajs';
import { randomUUID } from 'node:crypto';
import { KafkaTopic } from '../../common/constants/kafka-topics';
import { RequestContext } from '../../common/context/request-context';

export const KAFKA_CLIENT = Symbol('KAFKA_CLIENT');

export interface AppEventPayload {
  eventId: string;
  correlationId: string;
  userId: string;
  occurredAt: string;
  transactionId?: string;
  status?: string;
  amount?: number;
  currency?: string;
  errorCode?: string;
  attemptCount?: number;
  cardId?: string;
  maskedPan?: string;
}

@Injectable()
export class KafkaProducerService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(KafkaProducerService.name);
  private readonly producer: Producer;
  private connectPromise: Promise<void> | null = null;

  constructor(
    @Inject(KAFKA_CLIENT) kafka: Kafka,
    private readonly config: ConfigService,
  ) {
    this.producer = kafka.producer({
      createPartitioner: Partitioners.LegacyPartitioner,
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      this.logger.log('Connecting Kafka producer...');
      await this.ensureConnected();
      this.logger.log('Kafka producer connected');
    } catch (error) {
      this.logger.error('Failed to connect Kafka producer', error instanceof Error ? error.stack : String(error));
    }
  }

  /** Publishes a typed application event with bounded retries and correlation headers. */
  async publish<T extends Partial<AppEventPayload>>(
    topic: KafkaTopic,
    payload: T,
    key?: string,
  ): Promise<void> {
    const message = {
      eventId: payload.eventId ?? randomUUID(),
      correlationId: payload.correlationId ?? RequestContext.getCorrelationId(),
      occurredAt: payload.occurredAt ?? new Date().toISOString(),
      ...payload,
    };
    const value = JSON.stringify(message);
    await this.ensureConnected();
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        await this.producer.send({
          topic,
          messages: [
            { key, value, headers: { correlationId: message.correlationId } },
          ],
        });
        this.logger.log({
          topic,
          key,
          correlationId: message.correlationId,
          size: Buffer.byteLength(value),
        });
        return;
      } catch (error) {
        this.logger.warn({
          message: 'Kafka publish failed, retrying',
          topic,
          key,
          attempt,
          error: error instanceof Error ? error.message : String(error),
        });
        if (attempt === 3) {
          this.logger.error({
            message: 'Kafka publish ultimately failed',
            topic,
            key,
            error: error instanceof Error ? error.stack : String(error),
          });
          throw error;
        }
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.producer.disconnect();
  }

  private async ensureConnected(): Promise<void> {
    this.connectPromise ??= this.producer.connect();
    await this.connectPromise;
  }
}
