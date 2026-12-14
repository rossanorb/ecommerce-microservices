import { MigrationInterface, QueryRunner } from "typeorm";

export class Identities1797170916797 implements MigrationInterface {
    name = 'Identities1797170916797'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "identities" ("uuid" uuid NOT NULL DEFAULT uuid_generate_v4(), "cpf_hash" character varying(128) NOT NULL, "cpf_encrypted" text, "status" character varying(20) NOT NULL DEFAULT 'active', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_f06eba6e0ea2c92c22bb21032fd" UNIQUE ("cpf_hash"), CONSTRAINT "PK_4046c6fb623b2351de1297680b3" PRIMARY KEY ("uuid"))`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "identities"`);
    }

}
