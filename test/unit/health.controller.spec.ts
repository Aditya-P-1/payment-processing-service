import { Test } from '@nestjs/testing';
import { HealthController } from '../../src/modules/health/health.controller';
import { DataSource } from 'typeorm';
import { KAFKA_CLIENT } from '../../src/modules/kafka/kafka-producer.service';
import { Kafka } from 'kafkajs';
import type { Response } from 'express';

describe('HealthController', () => {
  let controller: HealthController;
  const queryMock = jest.fn();
  const connect = jest.fn();
  const listTopics = jest.fn();
  const disconnect = jest.fn();
  const admin = { connect, listTopics, disconnect };
  const kafka = { admin: jest.fn(() => admin) } as unknown as Kafka;
  const dataSource = { query: queryMock } as unknown as DataSource;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        { provide: DataSource, useValue: dataSource },
        { provide: KAFKA_CLIENT, useValue: kafka },
      ],
    }).compile();

    controller = moduleRef.get<HealthController>(HealthController);
    queryMock.mockReset();
    connect.mockReset();
    listTopics.mockReset();
    disconnect.mockReset().mockResolvedValue(undefined);
  });

  it('returns ok when database and kafka are healthy', async () => {
    queryMock.mockResolvedValueOnce([{ '1': 1 }]);
    connect.mockResolvedValueOnce(undefined);
    listTopics.mockResolvedValueOnce([]);

    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const response = { status } as unknown as Response;

    await controller.check(response);

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'ok',
        checks: {
          database: { status: 'up', latencyMs: expect.any(Number) },
          kafka: { status: 'up', latencyMs: expect.any(Number) },
        },
      }),
    );
  });

  it('returns not ready when kafka is unavailable', async () => {
    queryMock.mockResolvedValueOnce([{ '1': 1 }]);
    connect.mockRejectedValueOnce(new Error('kafka unavailable'));

    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const response = { status } as unknown as Response;

    await controller.ready(response);

    expect(status).toHaveBeenCalledWith(503);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'not ready',
        checks: {
          database: { status: 'up', latencyMs: expect.any(Number) },
          kafka: { status: 'down', latencyMs: expect.any(Number) },
        },
      }),
    );
  });

  it('returns alive status for live check', async () => {
    const result = await controller.live();
    expect(result).toEqual(
      expect.objectContaining({
        status: 'alive',
        uptime: expect.any(Number),
        timestamp: expect.any(String),
      }),
    );
  });
});
