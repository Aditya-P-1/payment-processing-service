import { config } from 'dotenv';
import { DataSource } from 'typeorm';
import { Card } from './entities/card.entity';
import { CardToken } from './entities/card-token.entity';
import { TransactionEvent } from './entities/transaction-event.entity';
import { Transaction } from './entities/transaction.entity';
import { User } from './entities/user.entity';

config();

export default new DataSource({
  type: 'postgres',
  host: process.env.DATABASE_HOST,
  port: parseInt(process.env.DATABASE_PORT ?? '5432', 10),
  username: process.env.DATABASE_USER,
  password: process.env.DATABASE_PASSWORD,
  database: process.env.DATABASE_NAME,
  synchronize: false,
  logging: process.env.NODE_ENV === 'development',
  entities: [User, Card, CardToken, Transaction, TransactionEvent],
  migrations: ['dist/database/migrations/*.js'],
});
