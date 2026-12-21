import { Strategy } from 'passport-local';
import { PassportStrategy } from '@nestjs/passport';
import { AuthService } from '../../auth.service';
import type { AuthenticatedUser } from '../../auth.service';
import { Injectable } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { MESSAGES } from '../../../../../../shared/messages';

@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy) {
  constructor(private authService: AuthService) {
    super({
      usernameField: 'email',
      passwordField: 'password',
    });
  }

  validate(email: string, password: string): AuthenticatedUser {
    const user = this.authService.validateUser(email, password);
    if (!user) {
      throw new RpcException(MESSAGES.INVALID_CREDENTIALS);
    }

    return user;
  }
}
