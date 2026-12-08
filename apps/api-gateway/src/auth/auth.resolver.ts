import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { LoginInput } from './dto/user-input.dto.js';
import { ClientProxy } from '@nestjs/microservices';
import { Inject } from '@nestjs/common';
import { firstValueFrom } from 'rxjs';

@Resolver()
export class AuthResolver {
    constructor(@Inject('AUTH_SERVICE') private readonly authService: ClientProxy) {}

    @Query(() => String)
    api(): string {
        return 'Api Gateway';
    }

    @Mutation(() => String)
    async login(@Args('loginUserInput') loginUserInput: LoginInput): Promise<string> {
        return firstValueFrom(
            this.authService.send<string>({ cmd: 'login' }, loginUserInput),
        );
    }
}
