export class TenantUserPersistenceException extends Error {
  constructor(
    message = 'Failed to persist tenant user',
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'TenantUserPersistenceException';
  }
}

export class TenantUserAlreadyExistsException extends TenantUserPersistenceException {
  constructor(options?: ErrorOptions) {
    super('Tenant user already exists', options);
    this.name = 'TenantUserAlreadyExistsException';
  }
}
