import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { TenantUsers } from '../../entity';
import { UserRepository, type CreateTenantUser } from './user.repository';

export interface userInputActivation {
  token: string;
}
@Injectable()
export class UserService {
  constructor(private readonly tenantUserRepository: UserRepository) {}

  async findByUuid(
    uuid: string,
    manager?: EntityManager,
  ): Promise<TenantUsers | null> {
    return await this.tenantUserRepository.findByUuid(uuid, manager);
  }

  async findByTenantIdAndEmail(
    tenantId: string | undefined,
    email: string,
    manager?: EntityManager,
  ): Promise<TenantUsers | null> {
    if (!tenantId || !email) return null;
    return await this.tenantUserRepository.findByTenantIdAndEmail(
      tenantId,
      email,
      manager,
    );
  }

  async create(
    input: CreateTenantUser,
    manager?: EntityManager,
  ): Promise<TenantUsers> {
    return await this.tenantUserRepository.create(input, manager);
  }

  async updateActionTokenHash(
    tenantUserId: string,
    actionTokenHash: string,
    manager?: EntityManager,
  ): Promise<void> {
    await this.tenantUserRepository.updateActionTokenHash(
      tenantUserId,
      actionTokenHash,
      manager,
    );
  }

  async userActivation(input: userInputActivation): Promise<boolean> {
    return this.tenantUserRepository.activeUser(input.token);
  }
}
