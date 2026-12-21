import { Injectable } from '@nestjs/common';
import type Identities from '../../entity/Identities';
import { IdentityRepository } from './identity.repository';

@Injectable()
export class IdentityService {
  constructor(private readonly identityRepository: IdentityRepository) {}

  findByUuid(uuid: string): Promise<Identities | null> {
    return this.identityRepository.findByUuid(uuid);
  }
}
