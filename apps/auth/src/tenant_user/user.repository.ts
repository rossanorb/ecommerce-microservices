import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import type { EntityManager } from 'typeorm';
import { FieldNormalizer } from '../../../../shared/normalization/field-normalizer';
import { TenantUsers } from '../../entity';
import { UserStatus } from '../../entity/user-status.enum';
import {
  TenantUserAlreadyExistsException,
  TenantUserPersistenceException,
} from './user.exceptions';

export interface CreateTenantUser {
  tenantId: string;
  identityUuid: string;
  email: string;
  emailNormalized: string;
  passwordHash: string;
  fullName?: string | null;
  status: UserStatus;
  actionTokenHash?: string | null;
}

@Injectable()
export class UserRepository {
  constructor(
    @InjectRepository(TenantUsers)
    private readonly repo: Repository<TenantUsers>,
  ) {}

  private repository(manager?: EntityManager): Repository<TenantUsers> {
    return manager?.getRepository(TenantUsers) ?? this.repo;
  }

  findByUuid(
    uuid: string,
    manager?: EntityManager,
  ): Promise<TenantUsers | null> {
    return this.repository(manager).findOneBy({
      identity_uuid: uuid,
    });
  }

  async findByTenantIdAndEmail(
    tenantId: string,
    email: string,
    manager?: EntityManager,
  ): Promise<TenantUsers | null> {
    if (!tenantId || !email) return null;
    const emailNormalized = FieldNormalizer.normalizeEmail(email);
    return this.repository(manager).findOneBy({
      tenantId,
      emailNormalized,
    });
  }

  async create(
    input: CreateTenantUser,
    manager?: EntityManager,
  ): Promise<TenantUsers> {
    const repo = this.repository(manager);
    const tenantUser = new TenantUsers();
    tenantUser.tenantId = input.tenantId;
    tenantUser.identity_uuid = input.identityUuid;
    tenantUser.email = input.email;
    tenantUser.emailNormalized = input.emailNormalized;
    tenantUser.passwordHash = input.passwordHash;
    tenantUser.fullName = input.fullName ?? null;
    tenantUser.status = input.status;
    tenantUser.actionTokenHash = input.actionTokenHash ?? null;
    tenantUser.lastLoginAt = null;

    try {
      return await repo.save(tenantUser);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code === '23505'
      ) {
        throw new TenantUserAlreadyExistsException({ cause: error });
      }
      throw new TenantUserPersistenceException(
        'Failed to persist tenant user',
        { cause: error },
      );
    }
  }

  async updateActionTokenHash(
    tenantUserId: string,
    actionTokenHash: string,
    manager?: EntityManager,
  ): Promise<void> {
    try {
      await this.repository(manager).update(
        { id: tenantUserId },
        { actionTokenHash },
      );
    } catch (error) {
      throw new TenantUserPersistenceException(
        'Failed to update tenant user action token',
        { cause: error },
      );
    }
  }
}
