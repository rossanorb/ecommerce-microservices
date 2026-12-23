import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddActionTokenHashToTenantUsers1797967077996 implements MigrationInterface {
  name = 'AddActionTokenHashToTenantUsers1797967077996';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "tenant_users" ADD "action_token_hash" character varying(128)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "tenant_users" DROP COLUMN "action_token_hash"`,
    );
  }
}
