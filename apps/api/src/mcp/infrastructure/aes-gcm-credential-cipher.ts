import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import type { CredentialCipher } from '../domain/credential-cipher.js';
import type { McpCredentials } from '../domain/mcp-server.js';

const KEY_BYTES = 32;
const NONCE_BYTES = 12;
const TAG_BYTES = 16;

export function requireEncryptionKey() {
  const raw = process.env.MCP_ENCRYPTION_KEY?.trim();

  if (!raw) {
    throw new Error(
      'MCP_ENCRYPTION_KEY não está definida. Gere uma chave com "openssl rand -base64 32" e configure apps/api/.env antes de subir a API.',
    );
  }

  let key: Buffer;
  try {
    key = Buffer.from(raw, 'base64');
  } catch {
    throw new Error('MCP_ENCRYPTION_KEY deve ser uma string base64 válida.');
  }

  if (key.length !== KEY_BYTES) {
    throw new Error(
      'MCP_ENCRYPTION_KEY deve representar 32 bytes (use "openssl rand -base64 32").',
    );
  }

  return key;
}

export class AesGcmCredentialCipher implements CredentialCipher {
  constructor(private readonly key: Buffer) {}

  encrypt(value: McpCredentials): Uint8Array {
    const nonce = randomBytes(NONCE_BYTES);
    const cipher = createCipheriv('aes-256-gcm', this.key, nonce);
    const encrypted = Buffer.concat([
      cipher.update(JSON.stringify(value), 'utf8'),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();

    return new Uint8Array(Buffer.concat([nonce, tag, encrypted]));
  }

  decrypt(payload: Uint8Array): McpCredentials {
    const buffer = Buffer.from(payload);

    if (buffer.length <= NONCE_BYTES + TAG_BYTES) {
      throw new Error('Payload de credenciais MCP inválido.');
    }

    const nonce = buffer.subarray(0, NONCE_BYTES);
    const tag = buffer.subarray(NONCE_BYTES, NONCE_BYTES + TAG_BYTES);
    const encrypted = buffer.subarray(NONCE_BYTES + TAG_BYTES);

    const decipher = createDecipheriv('aes-256-gcm', this.key, nonce);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]).toString('utf8');

    return JSON.parse(decrypted) as McpCredentials;
  }
}
