import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../../database/entities/user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  /** Finds a user by normalized email address. */
  async findByEmail(email: string): Promise<User | null> {
    return this.users.findOne({ where: { email: email.toLowerCase() } });
  }

  /** Finds an active user by id. */
  async findById(id: string): Promise<User | null> {
    return this.users.findOne({ where: { id, isActive: true } });
  }

  /** Persists a new active user. */
  async create(email: string, passwordHash: string): Promise<User> {
    return this.users.save(
      this.users.create({ email: email.toLowerCase(), passwordHash }),
    );
  }
}
