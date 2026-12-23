import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import type { EntityManager } from 'typeorm';
import { Repository } from 'typeorm';
import { FieldCipher } from '../../../../shared/encryption/field-cipher';
import { FieldHasher } from '../../../../shared/encryption/field-hasher';
import Identities from '../../entity/Identities';
import { UserStatus } from '../../entity/user-status.enum';
import { IdentitySaveFailedException } from './identity.exceptions';

export interface CreateIdentity {
  email: string;
}

@Injectable()
export class IdentityRepository {
  constructor(
    @InjectRepository(Identities)
    private readonly repo: Repository<Identities>,
    private readonly cipher: FieldCipher,
    private readonly hasher: FieldHasher,
  ) {}

  findByUuid(
    uuid: string,
    manager?: EntityManager,
  ): Promise<Identities | null> {
    const repo = manager?.getRepository(Identities) ?? this.repo;
    return repo.findOneBy({ uuid });
  }

  findByUuidHash(
    uuidHash: string,
    manager?: EntityManager,
  ): Promise<Identities | null> {
    const repo = manager?.getRepository(Identities) ?? this.repo;
    return repo.findOneBy({ uuidHash });
  }

  async create(
    input: CreateIdentity,
    manager?: EntityManager,
  ): Promise<Identities> {
    const repo = manager?.getRepository(Identities) ?? this.repo;
    const uuid = randomUUID();
    const identity = new Identities();
    identity.uuid = uuid;
    identity.uuidHash = this.hasher.hashEmail(input.email);
    identity.uuidEncrypted = this.cipher.encrypt(uuid);
    identity.status = UserStatus.PENDING_VERIFICATION;

    try {
      await repo
        .createQueryBuilder()
        .insert()
        .into(Identities)
        .values(identity)
        .orIgnore()
        .execute();
      const persisted = await repo.findOneBy({ uuidHash: identity.uuidHash });
      if (persisted === null) {
        throw new IdentitySaveFailedException();
      }
      return persisted;
    } catch (error) {
      if (error instanceof IdentitySaveFailedException) throw error;
      throw new IdentitySaveFailedException({ cause: error });
    }
  }
}
