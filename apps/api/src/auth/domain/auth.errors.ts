export class InvalidCredentialsError extends Error {
  constructor() {
    super('Credenciais inválidas.');
    this.name = 'InvalidCredentialsError';
  }
}

export class EmailAlreadyInUseError extends Error {
  constructor() {
    super('Este e-mail já está em uso.');
    this.name = 'EmailAlreadyInUseError';
  }
}
