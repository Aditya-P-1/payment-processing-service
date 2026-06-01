import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { InvalidEncryptedDataException } from '../../common/exceptions';

export interface EncryptedPayload {
  ciphertext: Buffer;
  iv: Buffer;
  authTag: Buffer;
}

@Injectable()
export class EncryptionService implements OnModuleInit {
  private key: Buffer;

  constructor(private readonly config: ConfigService) {
    this.key = Buffer.from(
      config.getOrThrow<string>('app.encryptionKey'),
      'hex',
    );
  }

  onModuleInit(): void {
    if (this.key.length !== 32)
      throw new Error('ENCRYPTION_KEY must decode to exactly 32 bytes');
  }

  /** Encrypts plaintext using AES-256-GCM and optional AAD binding. */
  encrypt(plaintext: string, aad?: string): EncryptedPayload {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    if (aad) cipher.setAAD(Buffer.from(aad));
    const ciphertext = Buffer.concat([
      cipher.update(plaintext, 'utf8'),
      cipher.final(),
    ]);
    return { ciphertext, iv, authTag: cipher.getAuthTag() };
  }

  /** Decrypts AES-256-GCM payload and verifies authentication tag. */
  decrypt(payload: EncryptedPayload, aad?: string): string {
    try {
      const decipher = createDecipheriv('aes-256-gcm', this.key, payload.iv);
      if (aad) decipher.setAAD(Buffer.from(aad));
      decipher.setAuthTag(payload.authTag);
      return Buffer.concat([
        decipher.update(payload.ciphertext),
        decipher.final(),
      ]).toString('utf8');
    } catch {
      throw new InvalidEncryptedDataException();
    }
  }
}
