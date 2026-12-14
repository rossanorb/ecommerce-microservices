import { MigrationInterface, QueryRunner } from "typeorm";

export class TenantDomains1797280164525 implements MigrationInterface {
    name = 'TenantDomains1797280164525'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "tenant_domains" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "client_id" uuid, "domain" character varying(255) NOT NULL, "is_primary" boolean NOT NULL DEFAULT false, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_114ca3e45874f37ae9fef0ea6b5" UNIQUE ("domain"), CONSTRAINT "PK_5ade9ab3ed3d7eebef7a8ea5bdd" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "tenant_domains" ADD CONSTRAINT "tenant_domains_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "tenant_domains" DROP CONSTRAINT "tenant_domains_tenant_id_fkey"`);
        await queryRunner.query(`DROP TABLE "tenant_domains"`);
    }

}
