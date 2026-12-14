import { MigrationInterface, QueryRunner } from "typeorm";

export class TenantClients1797284822410 implements MigrationInterface {
    name = 'TenantClients1797284822410'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "tenant_clients" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "client_key" character varying(120) NOT NULL, "name" character varying(140) NOT NULL, "allowed_origins" text NOT NULL, "redirect_uris" text NOT NULL, "is_active" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_c45cf2bbddbb3f789a0ca6514ea" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "tenant_clients" ADD CONSTRAINT "tenant_clients_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "tenant_clients" DROP CONSTRAINT "tenant_clients_tenant_id_fkey"`);
        await queryRunner.query(`DROP TABLE "tenant_clients"`);
    }

}
