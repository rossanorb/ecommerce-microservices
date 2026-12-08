import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module.js';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { join } from 'path';
@Module({
  imports: [
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      graphiql: true,
      autoSchemaFile: join(process.cwd(), 'apps/api-gateway/schema.gql'),
      sortSchema: true,
    }),    
    AuthModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
