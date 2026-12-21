import { Inject, UnauthorizedException } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import { LoginInput } from './dto/login-input.dto';
import { LoginOutput } from './dto/login-outout.dto';
import { RegisterUserInput } from './dto/register-input.dto';
import { RegisterUserOutput } from './dto/register-user-output.dto';
import { MESSAGES } from '../../../../shared/messages';

@Resolver()
export class AuthResolver {
  constructor(
    @Inject('AUTH_SERVICE') private readonly authService: ClientProxy,
  ) {}

  @Query(() => String)
  api(): string {
    return 'Api Gateway';
  }

  @Mutation(() => LoginOutput)
  async login(
    @Args('loginInput') loginInput: LoginInput,
  ): Promise<LoginOutput> {
    try {
      const result = await firstValueFrom(
        this.authService.send<LoginOutput>({ cmd: 'login' }, loginInput),
      );
      return { access_token: result.access_token, user: result.user };
    } catch (error) {
      if (error instanceof Error) {
        throw error;
      }

      const message =
        typeof error === 'object' && error !== null && 'message' in error
          ? String((error as { message: unknown }).message)
          : MESSAGES.AUTHENTICATION_FAILED;
      throw new UnauthorizedException(message);
    }
  }

  @Mutation(() => RegisterUserOutput)
  async register(
    @Args('RegisterUserInput') input: RegisterUserInput,
  ): Promise<RegisterUserOutput> {
    try {
      const message = await firstValueFrom(
        this.authService.send<string>({ cmd: 'register' }, input),
      );

      return {
        message,
      };
    } catch (error) {
      return {
        message: MESSAGES.CONFIRMATION_EMAIL_FAILURE,
      };
    }
  }
}
