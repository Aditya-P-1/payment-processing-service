import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CardToken } from '../../database/entities/card-token.entity';
import { Card } from '../../database/entities/card.entity';
import { CardsController } from './cards.controller';
import { CardsService } from './cards.service';
import { EncryptionService } from './encryption.service';

@Module({
  imports: [TypeOrmModule.forFeature([Card, CardToken])],
  controllers: [CardsController],
  providers: [CardsService, EncryptionService],
  exports: [CardsService, EncryptionService],
})
export class CardsModule {}
