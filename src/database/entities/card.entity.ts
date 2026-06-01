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
import { User } from './user.entity';
import { CardToken } from './card-token.entity';

@Entity('cards')
@Index(['userId'])
@Index(['userId', 'panHash'], { unique: true })
export class Card {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, (user) => user.cards, { nullable: false })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'pan_hash', type: 'varchar', length: 64 })
  panHash: string;

  @Column({ type: 'varchar', length: 19 })
  maskedPan: string;

  @Column({ type: 'varchar', length: 255 })
  cardholderName: string;

  @Column({ type: 'smallint' })
  expiryMonth: number;

  @Column({ type: 'smallint' })
  expiryYear: number;

  @Column({ type: 'varchar', length: 20, default: 'unknown' })
  cardType: string;

  @Column({ type: 'bytea' })
  encryptedPan: Buffer;

  @Column({ type: 'bytea' })
  encryptionIv: Buffer;

  @Column({ type: 'bytea' })
  encryptionTag: Buffer;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany(() => CardToken, (token) => token.card)
  tokens: CardToken[];
}
