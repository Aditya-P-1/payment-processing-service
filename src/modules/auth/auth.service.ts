import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import {
  EmailAlreadyExistsException,
  InvalidCredentialsException,
} from '../../common/exceptions';
import { User } from '../../database/entities/user.entity';
import { UsersService } from '../users/users.service';

const BCRYPT_ROUNDS = 12;

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  /** Registers a new user account.
   * @throws EmailAlreadyExistsException when email is already registered.
   */
  async register(
    email: string,
    password: string,
  ): Promise<{ userId: string; email: string; createdAt: Date }> {
    if (await this.users.findByEmail(email))
      throw new EmailAlreadyExistsException();
    const user = await this.users.create(
      email,
      await bcrypt.hash(password, BCRYPT_ROUNDS),
    );
    return { userId: user.id, email: user.email, createdAt: user.createdAt };
  }

  /** Authenticates a user and returns a short-lived JWT.
   * @throws InvalidCredentialsException when credentials are invalid.
   */
  async login(
    email: string,
    password: string,
  ): Promise<{ accessToken: string; tokenType: 'Bearer'; expiresIn: number }> {
    const user = await this.users.findByEmail(email);
    if (!user || !(await bcrypt.compare(password, user.passwordHash)))
      throw new InvalidCredentialsException();
    const expiresIn = this.expiresInSeconds(
      this.config.get<string>('app.jwtExpiresIn', '15m'),
    );
    return {
      accessToken: await this.sign(user, expiresIn),
      tokenType: 'Bearer',
      expiresIn,
    };
  }

  private async sign(user: User, expiresIn: number): Promise<string> {
    return this.jwt.signAsync(
      { sub: user.id, email: user.email },
      { expiresIn },
    );
  }

  private expiresInSeconds(value: string): number {
    if (value.endsWith('m')) return Number(value.slice(0, -1)) * 60;
    if (value.endsWith('h')) return Number(value.slice(0, -1)) * 3600;
    return Number(value);
  }
}
