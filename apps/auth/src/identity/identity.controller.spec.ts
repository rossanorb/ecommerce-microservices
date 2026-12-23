import { MESSAGES } from '../../../../shared/messages';
import { UserStatus } from '../../entity/user-status.enum';
import type { TenantDomainsService } from '../tenant_domains/tenant-domains.service';
import type { UserService } from '../tenant_user/user.service';
import {
  TenantUserAlreadyExistsException,
  TenantUserPersistenceException,
} from '../tenant_user/user.exceptions';
import { RpcException } from '@nestjs/microservices';
import {
  IdentityAlreadyExistsException,
  IdentitySaveFailedException,
} from './identity.exceptions';
import { IdentityController } from './identity.controller';
import type { IdentityService } from './identity.service';

describe('IdentityController', () => {
  const register = vi.fn();
  const resendActivation = vi.fn();
  const findByTenantIdAndEmail = vi.fn();
  const findTenantByDomain = vi.fn();
  const controller = new IdentityController(
    { register, resendActivation } as unknown as IdentityService,
    { findByTenantIdAndEmail } as unknown as UserService,
    { findTenantByDomain } as unknown as TenantDomainsService,
  );
  const input = {
    email: 'jane@example.com',
    password: 'secret',
    confirmPassword: 'secret',
    domain: 'shop.example.com',
  };

  beforeEach(() => {
    register.mockReset();
    resendActivation.mockReset();
    findByTenantIdAndEmail.mockReset();
    findTenantByDomain.mockReset();
    findTenantByDomain.mockResolvedValue({
      tenantId: 'tenant-1',
      domain: 'shop.example.com',
    });
    findByTenantIdAndEmail.mockResolvedValue(null);
  });

  it('returns DOMAIN_NOT_ALLOWED for an unknown domain', async () => {
    findTenantByDomain.mockResolvedValue(null);

    await expect(controller.register(input)).resolves.toBe(
      MESSAGES.DOMAIN_NOT_ALLOWED,
    );
    expect(findByTenantIdAndEmail).not.toHaveBeenCalled();
    expect(register).not.toHaveBeenCalled();
  });

  it('rejects mismatched password confirmation', async () => {
    const error = await controller
      .register({ ...input, confirmPassword: 'different' })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(RpcException);
    expect((error as RpcException).getError()).toBe(
      MESSAGES.PASSWORDS_DO_NOT_MATCH,
    );
    expect(findByTenantIdAndEmail).not.toHaveBeenCalled();
    expect(register).not.toHaveBeenCalled();
  });

  it('returns REGISTRATION_ALREADY_EXISTS without sending mail for an existing active tenant user', async () => {
    findByTenantIdAndEmail.mockResolvedValue({
      id: 'tenant-user-1',
      status: UserStatus.ACTIVE,
    });

    await expect(controller.register(input)).resolves.toBe(
      MESSAGES.REGISTRATION_ALREADY_EXISTS,
    );
    expect(register).not.toHaveBeenCalled();
    expect(resendActivation).not.toHaveBeenCalled();
  });

  it('resends the activation link for an existing pending tenant user', async () => {
    findByTenantIdAndEmail.mockResolvedValue({
      id: 'tenant-user-1',
      email: 'jane@example.com',
      status: UserStatus.PENDING_VERIFICATION,
    });
    resendActivation.mockResolvedValue(undefined);

    await expect(controller.register(input)).resolves.toBe(
      MESSAGES.CONFIRMATION_EMAIL,
    );
    expect(register).not.toHaveBeenCalled();
    expect(resendActivation).toHaveBeenCalledWith({
      tenantUserId: 'tenant-user-1',
      email: 'jane@example.com',
      domain: 'shop.example.com',
    });
  });

  it('maps a resend persistence failure to REGISTRATION_FAILED', async () => {
    findByTenantIdAndEmail.mockResolvedValue({
      id: 'tenant-user-1',
      email: 'jane@example.com',
      status: UserStatus.PENDING_VERIFICATION,
    });
    resendActivation.mockRejectedValue(new TenantUserPersistenceException());

    const error = await controller.register(input).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(RpcException);
    expect((error as RpcException).getError()).toBe(
      MESSAGES.REGISTRATION_FAILED,
    );
  });

  it('registers the user and returns CONFIRMATION_EMAIL', async () => {
    register.mockResolvedValue(undefined);

    await expect(controller.register(input)).resolves.toBe(
      MESSAGES.CONFIRMATION_EMAIL,
    );
    expect(findByTenantIdAndEmail).toHaveBeenCalledWith(
      'tenant-1',
      'jane@example.com',
    );
    expect(register).toHaveBeenCalledWith({
      tenantId: 'tenant-1',
      email: 'jane@example.com',
      password: 'secret',
      domain: 'shop.example.com',
    });
  });

  it('uses the tenant domain returned by the domain lookup', async () => {
    findTenantByDomain.mockResolvedValue({
      tenantId: 'tenant-1',
      domain: 'canonical.example.com',
    });
    register.mockResolvedValue(undefined);

    await expect(
      controller.register({ ...input, domain: 'SHOP.EXAMPLE.COM' }),
    ).resolves.toBe(MESSAGES.CONFIRMATION_EMAIL);
    expect(register).toHaveBeenCalledWith(
      expect.objectContaining({ domain: 'canonical.example.com' }),
    );
  });

  it('maps IdentityAlreadyExistsException to an RpcException', async () => {
    register.mockRejectedValue(new IdentityAlreadyExistsException());

    const error = await controller.register(input).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(RpcException);
    expect((error as RpcException).getError()).toBe(
      MESSAGES.REGISTRATION_ALREADY_EXISTS,
    );
  });

  it('maps TenantUserAlreadyExistsException to an RpcException', async () => {
    register.mockRejectedValue(new TenantUserAlreadyExistsException());

    const error = await controller.register(input).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(RpcException);
    expect((error as RpcException).getError()).toBe(
      MESSAGES.REGISTRATION_ALREADY_EXISTS,
    );
  });

  it('maps IdentitySaveFailedException to an RpcException', async () => {
    register.mockRejectedValue(new IdentitySaveFailedException());

    const error = await controller.register(input).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(RpcException);
    expect((error as RpcException).getError()).toBe(
      MESSAGES.REGISTRATION_FAILED,
    );
  });

  it('maps TenantUserPersistenceException to an RpcException', async () => {
    register.mockRejectedValue(new TenantUserPersistenceException());

    const error = await controller.register(input).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(RpcException);
    expect((error as RpcException).getError()).toBe(
      MESSAGES.REGISTRATION_FAILED,
    );
  });

  it('rethrows unexpected errors', async () => {
    const unexpected = new Error('unexpected');
    register.mockRejectedValue(unexpected);

    await expect(controller.register(input)).rejects.toBe(unexpected);
  });
});
