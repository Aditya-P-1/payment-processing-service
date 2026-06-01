import type { User } from '../../database/entities/user.entity';

declare module 'express-serve-static-core' {
  interface Request {
    user?: Pick<User, 'id' | 'email'>;
  }
}
