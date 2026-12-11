import { Field, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class UserOutput {
  @Field(() => Int)
  id!: number;

  @Field()
  email!: string;
}

@ObjectType()
export class LoginOutput {
  @Field()
  access_token!: string;

  @Field(() => UserOutput)
  user!: UserOutput;
}
