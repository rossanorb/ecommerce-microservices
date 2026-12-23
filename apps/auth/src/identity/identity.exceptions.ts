export class IdentityPersistenceException extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'IdentityPersistenceException';
  }
}

export class IdentityAlreadyExistsException extends IdentityPersistenceException {
  constructor(options?: ErrorOptions) {
    super('Identity already exists', options);
    this.name = 'IdentityAlreadyExistsException';
  }
}

export class IdentitySaveFailedException extends IdentityPersistenceException {
  constructor(options?: ErrorOptions) {
    super('Failed to save identity', options);
    this.name = 'IdentitySaveFailedException';
  }
}
