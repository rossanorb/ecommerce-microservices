import { MigrationInterface, QueryRunner } from 'typeorm';
import { USER_STATUS_CHECK_SQL } from '../../entity/user-status.enum';

export class AddUserStatusCheckConstraints1798029526883 implements MigrationInterface {
  name = 'AddUserStatusCheckConstraints1798029526883';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "identities" ADD CONSTRAINT "chk_identities_status" CHECK (${USER_STATUS_CHECK_SQL})`,
    );
    await queryRunner.query(
      `ALTER TABLE "tenant_users" ADD CONSTRAINT "chk_tenant_users_status" CHECK (${USER_STATUS_CHECK_SQL})`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "tenant_users" DROP CONSTRAINT "chk_tenant_users_status"`,
    );
    await queryRunner.query(
      `ALTER TABLE "identities" DROP CONSTRAINT "chk_identities_status"`,
    );
  }
}
