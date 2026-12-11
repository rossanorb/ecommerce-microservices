import { Controller, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import type { AuthenticatedUser } from './auth.service.js';
import { MessagePattern } from '@nestjs/microservices';
import { Authentication } from './security/guards/authentication.guard.js';
import { CurrentUser } from './security/decorators/current-user.decorator.js';


@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @UseGuards(Authentication)
  @MessagePattern({ cmd: 'login' })
  login(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.login(user);
  }
}
