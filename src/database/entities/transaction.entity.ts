import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { TransactionStatus } from '../../modules/transactions/transaction-status.enum';
import { CardToken } from './card-token.entity';
import { TransactionEvent } from './transaction-event.entity';
import { User } from './user.entity';

@Entity('transactions')
@Index(['userId', 'createdAt'])
@Index(['idempotencyKey'])
@Index(['status'])
export class Transaction {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, (user) => user.transactions, { nullable: false })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'card_token_id', type: 'uuid' })
  cardTokenId: string;

  @ManyToOne(() => CardToken, { nullable: false })
  @JoinColumn({ name: 'card_token_id' })
  cardToken: CardToken;

  @Column({ type: 'bigint' })
  amount: number;

  @Column({ type: 'varchar', length: 3 })
  currency: string;

  @Column({ type: 'varchar', length: 20, default: TransactionStatus.INITIATED })
  status: TransactionStatus;

  @Column({ type: 'varchar', length: 50, nullable: true })
  authorizationCode: string | null;

  @Column({ type: 'varchar', length: 255, unique: true })
  idempotencyKey: string;

  @Column({ type: 'smallint', default: 0 })
  attemptCount: number;

  @Column({ type: 'uuid' })
  correlationId: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  description: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  failureCode: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  failureReason: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  processedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany(() => TransactionEvent, (event) => event.transaction)
  events: TransactionEvent[];
}
