export class ApiKeyNotFoundError extends Error {
  constructor() {
    super('API key not found.');
    this.name = 'ApiKeyNotFoundError';
  }
}

export class ApiKeyAlreadyRevokedError extends Error {
  constructor() {
    super('API key already revoked.');
    this.name = 'ApiKeyAlreadyRevokedError';
  }
}

export class ApiKeyLimitExceededError extends Error {
  constructor() {
    super('API key limit reached (maximum 10 usable keys).');
    this.name = 'ApiKeyLimitExceededError';
  }
}
