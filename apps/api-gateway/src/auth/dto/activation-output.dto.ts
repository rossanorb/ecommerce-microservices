import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class ActivationOutput {
  @Field()
  status!: boolean;

  @Field()
  message!: string;
}
