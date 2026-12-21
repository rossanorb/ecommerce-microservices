import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { EntityManager } from 'typeorm';
import { Repository } from 'typeorm';
import Identities from '../../entity/Identities';

@Injectable()
export class IdentityRepository {
  constructor(
    @InjectRepository(Identities)
    private readonly repo: Repository<Identities>,
  ) {}

  findByUuid(
    uuid: string,
    manager?: EntityManager,
  ): Promise<Identities | null> {
    const repo = manager?.getRepository(Identities) ?? this.repo;
    return repo.findOneBy({ uuid });
  }
}
