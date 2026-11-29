import { Injectable } from '@nestjs/common';

@Injectable()
export class AuthService {
  getMicroserviceName(): string {
    return 'Auth Service';
  }
}
