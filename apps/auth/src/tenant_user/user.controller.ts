import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { type userInputActivation, UserService } from './user.service';

@Controller()
export class UserController {
  constructor(private readonly userService: UserService) {}
  @MessagePattern({ cmd: 'user_activation' })
  async registerConfirmation(
    @Payload() input: userInputActivation,
  ): Promise<boolean> {
    return await this.userService.userActivation(input);
  }
}
