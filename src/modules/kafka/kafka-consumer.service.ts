import {
  Inject,
  Injectable,
  Logger,
  OnApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Consumer, EachMessagePayload, Kafka } from 'kafkajs';
import { KafkaTopic } from '../../common/constants/kafka-topics';
import { KAFKA_CLIENT } from './kafka-producer.service';

@Injectable()
export class KafkaConsumerService
  implements OnModuleInit, OnApplicationShutdown
{
  private readonly logger = new Logger(KafkaConsumerService.name);
  private readonly consumer: Consumer;

  constructor(@Inject(KAFKA_CLIENT) kafka: Kafka, config: ConfigService) {
    this.consumer = kafka.consumer({
      groupId: config.get<string>('kafka.groupId', 'payment-provider-group'),
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.consumer.connect();
      await this.consumer.subscribe({
        topics: [KafkaTopic.PAYMENT_RETRY, KafkaTopic.PAYMENT_DLQ],
        fromBeginning: false,
      });
      await this.consumer.run({
        autoCommit: false,
        eachMessage: (payload) => this.handle(payload),
      });
    } catch (error) {
      this.logger.warn({
        message: 'Kafka consumer unavailable at startup',
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.consumer.disconnect();
  }

  private async handle(payload: EachMessagePayload): Promise<void> {
    try {
      this.logger.log({
        topic: payload.topic,
        partition: payload.partition,
        offset: payload.message.offset,
        value: payload.message.value?.toString(),
      });
    } catch (error) {
      this.logger.error(
        'Kafka consumer processing failed',
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      await payload.heartbeat();
      await this.consumer.commitOffsets([
        {
          topic: payload.topic,
          partition: payload.partition,
          offset: (Number(payload.message.offset) + 1).toString(),
        },
      ]);
    }
  }
}
