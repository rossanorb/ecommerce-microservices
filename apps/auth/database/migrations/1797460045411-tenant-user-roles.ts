import { MigrationInterface, QueryRunner } from "typeorm";

export class TenantUserRoles1797460045411 implements MigrationInterface {
    name = 'TenantUserRoles1797460045411'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "tenant_users" DROP CONSTRAINT "tenant_users_identity_uuid_fkey"`);
        await queryRunner.query(`DROP INDEX "public"."idx_tenant_users_identity"`);
        await queryRunner.query(`ALTER TABLE "tenant_users" RENAME COLUMN "identity_uuid" TO "identity_uid"`);
        await queryRunner.query(`CREATE TABLE "roles" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "code" character varying(100) NOT NULL, "name" character varying(150) NOT NULL, "description" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "uq_roles_tenant_code" UNIQUE ("tenant_id", "code"), CONSTRAINT "PK_c1433d71a4838793a49dcad46ab" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "tenant_user_roles" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_user_id" uuid NOT NULL, "role_id" uuid NOT NULL, "client_id" uuid, "assigned_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "uq_user_role_client" UNIQUE ("tenant_user_id", "role_id", "client_id"), CONSTRAINT "PK_8ceda34ff03c0af7f74b842d299" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_tenant_user_roles_user" ON "tenant_user_roles"  ("tenant_user_id") `);
        await queryRunner.query(`CREATE INDEX "idx_tenant_users_identity" ON "tenant_users"  ("identity_uid") `);
        await queryRunner.query(`ALTER TABLE "roles" ADD CONSTRAINT "roles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "tenant_users" ADD CONSTRAINT "tenant_users_identity_uid_fkey" FOREIGN KEY ("identity_uid") REFERENCES "identities"("uuid") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "tenant_user_roles" ADD CONSTRAINT "tenant_user_roles_tenant_user_id_fkey" FOREIGN KEY ("tenant_user_id") REFERENCES "tenant_users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "tenant_user_roles" ADD CONSTRAINT "tenant_user_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "tenant_user_roles" ADD CONSTRAINT "tenant_user_roles_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "tenant_clients"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "tenant_user_roles" DROP CONSTRAINT "tenant_user_roles_client_id_fkey"`);
        await queryRunner.query(`ALTER TABLE "tenant_user_roles" DROP CONSTRAINT "tenant_user_roles_role_id_fkey"`);
        await queryRunner.query(`ALTER TABLE "tenant_user_roles" DROP CONSTRAINT "tenant_user_roles_tenant_user_id_fkey"`);
        await queryRunner.query(`ALTER TABLE "tenant_users" DROP CONSTRAINT "tenant_users_identity_uid_fkey"`);
        await queryRunner.query(`ALTER TABLE "roles" DROP CONSTRAINT "roles_tenant_id_fkey"`);
        await queryRunner.query(`DROP INDEX "public"."idx_tenant_users_identity"`);
        await queryRunner.query(`DROP INDEX "public"."idx_tenant_user_roles_user"`);
        await queryRunner.query(`DROP TABLE "tenant_user_roles"`);
        await queryRunner.query(`DROP TABLE "roles"`);
        await queryRunner.query(`ALTER TABLE "tenant_users" RENAME COLUMN "identity_uid" TO "identity_uuid"`);
        await queryRunner.query(`CREATE INDEX "idx_tenant_users_identity" ON "tenant_users" USING btree ("identity_uuid") `);
        await queryRunner.query(`ALTER TABLE "tenant_users" ADD CONSTRAINT "tenant_users_identity_uuid_fkey" FOREIGN KEY ("identity_uuid") REFERENCES "identities"("uuid") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

}
