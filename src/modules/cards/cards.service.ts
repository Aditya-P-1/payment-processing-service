import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'node:crypto';
import { Repository } from 'typeorm';
import {
  CardExpiredException,
  CardNotFoundException,
  DuplicateCardException,
  InvalidCardNumberException,
} from '../../common/exceptions';
import { isValidLuhn } from '../../common/utils/luhn';
import { detectCardType, maskPan } from '../../common/utils/mask';
import { CardToken } from '../../database/entities/card-token.entity';
import { Card } from '../../database/entities/card.entity';
import { AddCardDto } from './dto/add-card.dto';
import { CardResponseDto } from './dto/card-response.dto';
import { EncryptionService } from './encryption.service';

@Injectable()
export class CardsService {
  constructor(
    @InjectRepository(Card) private readonly cards: Repository<Card>,
    @InjectRepository(CardToken) private readonly tokens: Repository<CardToken>,
    private readonly encryption: EncryptionService,
  ) {}

  /** Adds and tokenizes a new card. CVV is validated then discarded.
   * @throws InvalidCardNumberException when Luhn validation fails.
   * @throws CardExpiredException when expiry is not in the future.
   */
  async addCard(
    userId: string,
    dto: AddCardDto,
    correlationId: string,
  ): Promise<CardResponseDto> {
    if (!isValidLuhn(dto.cardNumber)) throw new InvalidCardNumberException();
    if (this.isExpired(dto.expiryMonth, dto.expiryYear))
      throw new CardExpiredException();
    const digits = dto.cardNumber.replace(/\D/g, '');
    const panHash = this.hashPan(digits);
    const existingCard = await this.cards.findOne({
      where: { userId, panHash },
    });
    if (existingCard) throw new DuplicateCardException();
    const encrypted = this.encryption.encrypt(digits, userId);
    const card = await this.cards.save(
      this.cards.create({
        userId,
        panHash,
        maskedPan: maskPan(digits),
        cardholderName: dto.cardholderName,
        expiryMonth: dto.expiryMonth,
        expiryYear: dto.expiryYear,
        cardType: detectCardType(digits),
        encryptedPan: encrypted.ciphertext,
        encryptionIv: encrypted.iv,
        encryptionTag: encrypted.authTag,
      }),
    );
    const token = await this.tokens.save(
      this.tokens.create({
        userId,
        cardId: card.id,
        token: randomBytes(32).toString('hex'),
      }),
    );
    // card add event publishing removed (minimal Kafka usage)
    return this.toResponse(card, token.token);
  }

  /** Lists active cards for a user without raw PANs or tokens. */
  async listCards(userId: string): Promise<CardResponseDto[]> {
    const cards = await this.cards.find({
      where: { userId, isActive: true },
      relations: { tokens: true },
      order: { createdAt: 'DESC' },
    });
    return cards.map((card) => {
      const activeToken = card.tokens?.find((token) => token.isActive)?.token;
      return this.toResponse(card, activeToken);
    });
  }

  /** Soft deletes a card and deactivates its tokens.
   * @throws CardNotFoundException when card is absent for the user.
   */
  async removeCard(
    userId: string,
    cardId: string,
    correlationId: string,
  ): Promise<void> {
    const card = await this.cards.findOne({
      where: { id: cardId, userId, isActive: true },
    });
    if (!card) throw new CardNotFoundException();
    card.isActive = false;
    await this.cards.save(card);
    await this.tokens.update({ cardId, userId }, { isActive: false });
    // card remove event publishing removed (minimal Kafka usage)
  }

  /** Resolves an active card token and owner card for payment processing. */
  async resolveToken(cardToken: string): Promise<CardToken | null> {
    return this.tokens.findOne({
      where: { token: cardToken, isActive: true },
      relations: { card: true },
    });
  }

  /** Decrypts a user's card PAN. */
  decryptPan(card: Card, userId: string): string {
    return this.encryption.decrypt(
      {
        ciphertext: card.encryptedPan,
        iv: card.encryptionIv,
        authTag: card.encryptionTag,
      },
      userId,
    );
  }

  private hashPan(digits: string): string {
    return createHash('sha256').update(digits, 'utf8').digest('hex');
  }

  private isExpired(month: number, year: number): boolean {
    const now = new Date();
    return (
      year < now.getUTCFullYear() ||
      (year === now.getUTCFullYear() && month < now.getUTCMonth() + 1)
    );
  }

  private toResponse(card: Card, token?: string): CardResponseDto {
    return {
      cardId: card.id,
      token,
      maskedPan: card.maskedPan,
      cardType: card.cardType,
      expiryMonth: card.expiryMonth,
      expiryYear: card.expiryYear,
      createdAt: card.createdAt,
    };
  }
}
