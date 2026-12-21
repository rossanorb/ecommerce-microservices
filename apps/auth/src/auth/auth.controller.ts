import { Controller, UseGuards } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import { $input } from 'zod';
import type { AuthenticatedUser } from './auth.service';
import { AuthService } from './auth.service';
import { CurrentUser } from './security/decorators/current-user.decorator';
import { Authentication } from './security/guards/authentication.guard';
import { MESSAGES } from '../../../../shared/messages';

@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @UseGuards(Authentication)
  @MessagePattern({ cmd: 'login' })
  login(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.login(user);
  }

  @MessagePattern({ cmd: 'register' })
  register(RegisterUserInput: $input) {
    return MESSAGES.CONFIRMATION_EMAIL;
  }
}
