import {
  requireEncryptionKey,
  AesGcmCredentialCipher,
} from './aes-gcm-credential-cipher.js';

const KEY = 'K+ysbcLrCDNMZZef1h13Nsl5CmCdOtCVuAXcJSzcnuY=';

describe('AesGcmCredentialCipher', () => {
  const original = process.env.MCP_ENCRYPTION_KEY;

  afterEach(() => {
    if (original === undefined) delete process.env.MCP_ENCRYPTION_KEY;
    else process.env.MCP_ENCRYPTION_KEY = original;
  });

  it('exige uma chave base64 de 32 bytes', () => {
    delete process.env.MCP_ENCRYPTION_KEY;
    expect(() => requireEncryptionKey()).toThrow(/MCP_ENCRYPTION_KEY/);

    process.env.MCP_ENCRYPTION_KEY = 'curta';
    expect(() => requireEncryptionKey()).toThrow(/32 bytes/);

    process.env.MCP_ENCRYPTION_KEY = KEY;
    expect(requireEncryptionKey()).toHaveLength(32);
  });

  it('cifra e descriptografa credenciais', () => {
    const cipher = new AesGcmCredentialCipher(Buffer.from(KEY, 'base64'));
    const value = {
      authorizationToken: 'secret-token',
      headers: { 'X-Tenant': 'acme' },
    };

    const encrypted = cipher.encrypt(value);

    expect(Buffer.from(encrypted).toString('utf8')).not.toContain(
      'secret-token',
    );
    expect(cipher.decrypt(encrypted)).toEqual(value);
  });

  it('usa nonce diferente a cada escrita', () => {
    const cipher = new AesGcmCredentialCipher(Buffer.from(KEY, 'base64'));

    const first = cipher.encrypt({ authorizationToken: 'secret' });
    const second = cipher.encrypt({ authorizationToken: 'secret' });

    expect(Buffer.from(first).toString('base64')).not.toBe(
      Buffer.from(second).toString('base64'),
    );
  });

  it('rejeita payload corrompido', () => {
    const cipher = new AesGcmCredentialCipher(Buffer.from(KEY, 'base64'));

    expect(() => cipher.decrypt(new Uint8Array([1, 2, 3]))).toThrow(/inválido/);
  });
});
