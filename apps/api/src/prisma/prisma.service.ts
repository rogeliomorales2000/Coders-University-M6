import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaClient } from '../generated/prisma/client.js';

const DEFAULT_TRANSACTION_MAX_WAIT_MS = 5_000;
const DEFAULT_TRANSACTION_TIMEOUT_MS = 5_000;

function positiveEnv(name: string, fallback: number) {
  const configured = Number(process.env[name]);
  return Number.isFinite(configured) && configured > 0 ? configured : fallback;
}

function transactionMaxWait() {
  return positiveEnv(
    'PRISMA_TRANSACTION_MAX_WAIT_MS',
    DEFAULT_TRANSACTION_MAX_WAIT_MS,
  );
}

function transactionTimeout() {
  return positiveEnv(
    'PRISMA_TRANSACTION_TIMEOUT_MS',
    DEFAULT_TRANSACTION_TIMEOUT_MS,
  );
}

function requireDatabaseUrl() {
  const value = process.env.DATABASE_URL?.trim();

  if (!value) {
    throw new Error(
      'DATABASE_URL não está definida. Configure apps/api/.env (veja .env.example) antes de subir a API.',
    );
  }

  return value;
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    super({
      adapter: new PrismaPg({ connectionString: requireDatabaseUrl() }),
    });
  }

  transactionOptions() {
    return { maxWait: transactionMaxWait(), timeout: transactionTimeout() };
  }

  transaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) {
    return this.$transaction(fn, this.transactionOptions());
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
