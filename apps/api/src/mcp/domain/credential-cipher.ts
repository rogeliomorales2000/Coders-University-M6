import type { McpCredentials } from './mcp-server.js';

export const CREDENTIAL_CIPHER = Symbol('CREDENTIAL_CIPHER');

export interface CredentialCipher {
  encrypt(value: McpCredentials): Uint8Array;
  decrypt(payload: Uint8Array): McpCredentials;
}
