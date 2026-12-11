import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { LoginInput } from './dto/login-input.dto.js';
import { LoginOutput } from './dto/login-outout.dto.js';
import { ClientProxy } from '@nestjs/microservices';
import { Inject, UnauthorizedException } from '@nestjs/common';
import { firstValueFrom } from 'rxjs';

@Resolver()
export class AuthResolver {
    constructor(@Inject('AUTH_SERVICE') private readonly authService: ClientProxy) {}

    @Query(() => String)
    api(): string {
        return 'Api Gateway';
    }

    @Mutation(() => LoginOutput)
    async login(@Args('loginInput') loginInput: LoginInput): Promise<LoginOutput> {
        try {
            const result = await firstValueFrom(
                this.authService.send<LoginOutput>(
                    { cmd: 'login' },
                    loginInput,
                ),
            );
            return { access_token: result.access_token, user: result.user };
        } catch (error) {
            if (error instanceof Error) {
                throw error;
            }

            const message =
                typeof error === 'object' && error !== null && 'message' in error
                    ? String((error as { message: unknown }).message)
                    : 'Authentication failed';
            throw new UnauthorizedException(message);
        }
    }
}
