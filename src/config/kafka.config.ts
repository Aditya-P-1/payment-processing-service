import { registerAs } from '@nestjs/config';

export const kafkaConfig = registerAs('kafka', () => ({
  brokers: process.env.KAFKA_BROKERS?.split(',') ?? ['localhost:9092'],
  clientId: process.env.KAFKA_CLIENT_ID ?? 'payment-provider',
  groupId: process.env.KAFKA_GROUP_ID ?? 'payment-provider-group',
  connectionTimeout: parseInt(
    process.env.KAFKA_CONNECTION_TIMEOUT ?? '3000',
    10,
  ),
  requestTimeout: parseInt(process.env.KAFKA_REQUEST_TIMEOUT ?? '30000', 10),
}));
