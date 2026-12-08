import { Controller } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { MessagePattern } from '@nestjs/microservices';

@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @MessagePattern({ cmd: 'login' })
  login(): string {
    return 'OWPQOUEOUWEWAWEDDAd54asd4asd564asd456';
  }
}
