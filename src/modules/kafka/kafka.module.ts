import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kafka } from 'kafkajs';
import { KAFKA_CLIENT, KafkaProducerService } from './kafka-producer.service';
import { KafkaConsumerService } from './kafka-consumer.service';
import { PaymentEventsConsumer } from './payment-events.consumer';

@Global()
@Module({
  providers: [
    {
      provide: KAFKA_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new Kafka({
          clientId: config.get<string>('kafka.clientId', 'payment-provider'),
          brokers: config.get<string[]>('kafka.brokers', ['localhost:9092']),
          connectionTimeout: config.get<number>(
            'kafka.connectionTimeout',
            3000,
          ),
          requestTimeout: config.get<number>('kafka.requestTimeout', 30000),
        }),
    },
    KafkaProducerService,
    KafkaConsumerService,
    PaymentEventsConsumer,
  ],
  exports: [KAFKA_CLIENT, KafkaProducerService],
})
export class KafkaModule {}
