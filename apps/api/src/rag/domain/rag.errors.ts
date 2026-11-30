export class RagValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RagValidationError';
  }
}

export class RagParsingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RagParsingError';
  }
}

export class RagDependencyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RagDependencyError';
  }
}
