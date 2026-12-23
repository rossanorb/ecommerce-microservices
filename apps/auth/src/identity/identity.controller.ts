import { Controller } from '@nestjs/common';
import { MessagePattern, Payload, RpcException } from '@nestjs/microservices';
import { MESSAGES } from '../../../../shared/messages';
import { UserStatus } from '../../entity/user-status.enum';
import { TenantDomainsService } from '../tenant_domains/tenant-domains.service';
import { UserService } from '../tenant_user/user.service';
import {
  TenantUserAlreadyExistsException,
  TenantUserPersistenceException,
} from '../tenant_user/user.exceptions';
import {
  IdentityAlreadyExistsException,
  IdentityPersistenceException,
} from './identity.exceptions';
import { IdentityService, type CreateUser } from './identity.service';

@Controller()
export class IdentityController {
  constructor(
    private readonly identityService: IdentityService,
    private readonly userService: UserService,
    private readonly tenantDomainService: TenantDomainsService,
  ) {}

  @MessagePattern({ cmd: 'register' })
  async register(@Payload() input: CreateUser) {
    try {
      const tenantDomain = await this.tenantDomainService.findTenantByDomain(
        input.domain,
      );

      if (tenantDomain === null) {
        return MESSAGES.DOMAIN_NOT_ALLOWED;
      }

      if (input.password !== input.confirmPassword) {
        throw new RpcException(MESSAGES.PASSWORDS_DO_NOT_MATCH);
      }

      const tenantUser = await this.userService.findByTenantIdAndEmail(
        tenantDomain.tenantId,
        input.email,
      );

      if (tenantUser !== null) {
        if (tenantUser.status === UserStatus.PENDING_VERIFICATION) {
          await this.identityService.resendActivation({
            tenantUserId: tenantUser.id,
            email: tenantUser.email,
            domain: tenantDomain.domain,
          });
          return MESSAGES.CONFIRMATION_EMAIL;
        }
        return MESSAGES.REGISTRATION_ALREADY_EXISTS;
      }

      await this.identityService.register({
        tenantId: tenantDomain.tenantId,
        email: input.email,
        password: input.password,
        domain: tenantDomain.domain,
      });

      return MESSAGES.CONFIRMATION_EMAIL;
    } catch (error) {
      if (error instanceof RpcException) {
        throw error;
      }
      if (
        error instanceof IdentityAlreadyExistsException ||
        error instanceof TenantUserAlreadyExistsException
      ) {
        throw new RpcException(MESSAGES.REGISTRATION_ALREADY_EXISTS);
      }
      if (
        error instanceof IdentityPersistenceException ||
        error instanceof TenantUserPersistenceException
      ) {
        throw new RpcException(MESSAGES.REGISTRATION_FAILED);
      }
      throw error;
    }
  }

  @MessagePattern({ cmd: 'register_confirmation' })
  registerConfirmation() {
    return 'NEW_IDENTITY_CREATED';
  }
}
