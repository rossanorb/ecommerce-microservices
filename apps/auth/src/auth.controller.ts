import { Controller, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import type { AuthenticatedUser } from './auth.service';
import { MessagePattern } from '@nestjs/microservices';
import { Authentication } from './security/guards/authentication.guard';
import { CurrentUser } from './security/decorators/current-user.decorator';

@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @UseGuards(Authentication)
  @MessagePattern({ cmd: 'login' })
  login(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.login(user);
  }
}
