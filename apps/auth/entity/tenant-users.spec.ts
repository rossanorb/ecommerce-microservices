import { getMetadataArgsStorage } from 'typeorm';
import TenantUsers from './tenant-users';
import { UserStatus, USER_STATUS_CHECK_SQL } from './user-status.enum';

describe('TenantUsers entity', () => {
  const columns = getMetadataArgsStorage().columns;
  const checks = getMetadataArgsStorage().checks;

  const columnOptionsFor = (propertyName: string) =>
    columns.find(
      (column) =>
        column.target === TenantUsers && column.propertyName === propertyName,
    )?.options;

  it('defaults status to active and checks it against UserStatus', () => {
    expect(columnOptionsFor('status')).toMatchObject({
      name: 'status',
      type: 'varchar',
      length: 20,
      default: UserStatus.ACTIVE,
    });
    expect(
      checks.find(
        (check) =>
          check.target === TenantUsers &&
          check.name === 'chk_tenant_users_status',
      ),
    ).toMatchObject({
      expression: USER_STATUS_CHECK_SQL,
    });
  });
});
