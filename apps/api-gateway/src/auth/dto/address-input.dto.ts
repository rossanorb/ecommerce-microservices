import { Field, InputType } from '@nestjs/graphql';

@InputType()
export class AddressInput {
  @Field()
  label: string;

  @Field()
  address_type: string;

  @Field()
  recipient_name: string;

  @Field()
  postal_code: string;

  @Field()
  street: string;

  @Field()
  number: string;

  @Field()
  complement: string;

  @Field()
  neighborhood: string;

  @Field()
  city: string;

  @Field()
  state: string;

  @Field()
  country_code: string;

  @Field()
  is_default: string;

  @Field()
  created_at: string;

  @Field()
  updated_at: string;
}

// fullname: input.fullname,
// email: input.email,
// password: input.password,
// label: input.label,
// address_type: input.address_type,
// recipient_name: input.recipient_name,
// postal_code: input.postal_code,
// street: input.street,
// number: input.number,
// complement: input.complement,
// neighborhood: input.neighborhood,
// city: input.city,
// state: input.state,
// country_code: input.country_code,
// is_default: input.is_default,
// created_at: input.created_at,
// updated_at: input.updated_at,
