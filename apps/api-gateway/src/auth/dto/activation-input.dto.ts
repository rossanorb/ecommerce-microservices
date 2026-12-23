import { Field, InputType } from '@nestjs/graphql';

@InputType()
export class ActivationInput {
  @Field()
  token: string;
}
