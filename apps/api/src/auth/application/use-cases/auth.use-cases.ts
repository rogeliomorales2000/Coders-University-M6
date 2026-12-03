import type { UserRecord } from '../../domain/user.js';
import type { UserRepository } from '../../domain/user.repository.js';
import {
  EmailAlreadyInUseError,
  InvalidCredentialsError,
} from '../../domain/auth.errors.js';
import bcrypt from 'bcryptjs';

const SALT_ROUNDS = 10;

export class RegisterUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute(input: {
    email: string;
    password: string;
  }): Promise<UserRecord> {
    const email = input.email.trim().toLowerCase();
    const existing = await this.users.findByEmail(email);
    if (existing) {
      throw new EmailAlreadyInUseError();
    }
    const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
    return this.users.create(email, passwordHash);
  }
}

export class LoginUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute(input: {
    email: string;
    password: string;
  }): Promise<UserRecord> {
    const email = input.email.trim().toLowerCase();
    const user = await this.users.findByEmail(email);
    if (!user) {
      throw new InvalidCredentialsError();
    }
    const ok = await bcrypt.compare(input.password, user.passwordHash);
    if (!ok) {
      throw new InvalidCredentialsError();
    }
    return user;
  }
}
