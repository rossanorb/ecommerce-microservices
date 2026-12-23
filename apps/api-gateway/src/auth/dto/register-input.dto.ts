import { Field, InputType } from '@nestjs/graphql';

@InputType()
export class RegisterUserInput {
  @Field()
  email!: string;

  @Field()
  password!: string;

  @Field()
  confirm_password!: string;

  @Field()
  domain: string;
}
