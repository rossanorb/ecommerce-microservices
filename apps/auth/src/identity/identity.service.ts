import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import { DataSource } from 'typeorm';
import type { EntityManager } from 'typeorm';
import { Outbox } from '@nestjs/outbox';
import { FieldCipher } from '../../../../shared/encryption/field-cipher';
import { FieldHasher } from '../../../../shared/encryption/field-hasher';
import { FieldNormalizer } from '../../../../shared/normalization/field-normalizer';
import type Identities from '../../entity/Identities';
import { UserService } from '../tenant_user/user.service';
import { TenantUserAlreadyExistsException } from '../tenant_user/user.exceptions';
import { IdentityRepository } from './identity.repository';

export interface CreateUser {
  email: string;
  password: string;
  confirmPassword: string;
  domain: string;
}

export interface CreateIdentity {
  email: string;
}

export interface RegisterUserInput {
  tenantId: string;
  email: string;
  password: string;
}

export const ACTIVATION_REQUESTED_TOPIC = 'identity.activation_requested';

export interface ActivationRequestedPayload {
  tenantUserId: string;
  email: string;
  tokenEncrypted: string;
}

@Injectable()
export class IdentityService {
  constructor(
    private readonly identityRepository: IdentityRepository,
    private readonly hasher: FieldHasher,
    private readonly cipher: FieldCipher,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly userService: UserService,
    private readonly outbox: Outbox<EntityManager>,
  ) {}

  findByUuid(uuid: string): Promise<Identities | null> {
    return this.identityRepository.findByUuid(uuid);
  }

  async create(
    input: CreateIdentity,
    manager?: EntityManager,
  ): Promise<Identities> {
    const emailNormalized = FieldNormalizer.normalizeEmail(input.email);
    const uuidHash = this.hasher.hashEmail(emailNormalized);

    const identity = await this.identityRepository.findByUuidHash(
      uuidHash,
      manager,
    );
    if (identity) {
      return identity;
    }

    return await this.identityRepository.create(
      { email: emailNormalized },
      manager,
    );
  }

  async register(input: RegisterUserInput): Promise<void> {
    const emailNormalized = FieldNormalizer.normalizeEmail(input.email);
    const token = randomBytes(32).toString('base64url');
    const actionTokenHash = this.hasher.hashActionToken(token);
    const tokenEncrypted = this.cipher.encrypt(token);
    const passwordHash = await bcrypt.hash(input.password, 10);

    await this.dataSource.transaction(async (manager) => {
      const existingUser = await this.userService.findByTenantIdAndEmail(
        input.tenantId,
        emailNormalized,
        manager,
      );
      if (existingUser) {
        throw new TenantUserAlreadyExistsException();
      }

      const identity = await this.create({ email: emailNormalized }, manager);

      const tenantUser = await this.userService.create(
        {
          tenantId: input.tenantId,
          identityUuid: identity.uuid,
          email: input.email,
          emailNormalized,
          passwordHash,
          fullName: null,
          status: 'pending_verification',
          actionTokenHash,
        },
        manager,
      );

      await this.outbox.add(manager, {
        topic: ACTIVATION_REQUESTED_TOPIC,
        key: tenantUser.id,
        payload: {
          tenantUserId: tenantUser.id,
          email: emailNormalized,
          tokenEncrypted,
        } satisfies ActivationRequestedPayload,
      });
    });

    this.outbox.notify();
  }
}
