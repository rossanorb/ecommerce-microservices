import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getMicroserviceName(): string {
    return 'API Gateway Service';
  }
}
