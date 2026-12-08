import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { LoginInput } from './dto/user-input.dto.js';

@Resolver()
export class AuthResolver {
    @Query(() => String)
    api(): string {
        return 'Api Gateway';
    }

    @Mutation(() => String)
    login(@Args('loginUserInput') loginUserInput: LoginInput): string {
        return 'access_token';
    }
}
