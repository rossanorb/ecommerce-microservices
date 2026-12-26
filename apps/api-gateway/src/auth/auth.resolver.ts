import { Inject, UnauthorizedException } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import { MESSAGES } from '../../../../shared/messages';
import { ActivationInput } from './dto/activation-input.dto';
import { ActivationOutput } from './dto/activation-output.dto';
import { LoginInput } from './dto/login-input.dto';
import { LoginOutput } from './dto/login-outout.dto';
import { RegisterUserInput } from './dto/register-input.dto';
import { RegisterUserOutput } from './dto/register-user-output.dto';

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
        this.authService.send<string>(
          { cmd: 'register' },
          {
            email: input.email,
            password: input.password,
            confirmPassword: input.confirm_password,
            domain: input.domain,
          },
        ),
      );

      return {
        message,
      };
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : typeof error === 'object' && error !== null && 'message' in error
            ? String((error as { message: unknown }).message)
            : undefined;

      return {
        message:
          typeof message === 'string' &&
          (Object.values(MESSAGES) as string[]).includes(message)
            ? message
            : MESSAGES.CONFIRMATION_EMAIL_FAILURE,
      };
    }
  }

  // @UseGuards(ActivationThrottlerGuard)
  @Mutation(() => ActivationOutput)
  async activation(
    @Args('ActivationInput') input: ActivationInput,
  ): Promise<ActivationOutput> {
    const actived = await firstValueFrom(
      this.authService.send<string>({ cmd: 'user_activation' }, input),
    );

    if (actived) {
      return {
        status: true,
        message: MESSAGES.ACTIVATION_SUCCESFUL,
      };
    }

    return {
      status: false,
      message: MESSAGES.ACTIVATION_FAILED,
    };
  }
}
