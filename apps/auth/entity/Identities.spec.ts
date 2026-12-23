import { getMetadataArgsStorage } from 'typeorm';
import Identities from './Identities';
import { UserStatus, USER_STATUS_CHECK_SQL } from './user-status.enum';

describe('Identities entity', () => {
  const columns = getMetadataArgsStorage().columns;
  const checks = getMetadataArgsStorage().checks;

  const columnOptionsFor = (propertyName: string) =>
    columns.find(
      (column) =>
        column.target === Identities && column.propertyName === propertyName,
    )?.options;

  it('maps uuidHash to the uuid_hash column', () => {
    expect(columnOptionsFor('uuidHash')).toMatchObject({
      name: 'uuid_hash',
      type: 'varchar',
      length: 128,
      unique: true,
    });
  });

  it('maps uuidEncrypted to the uuid_encrypted column', () => {
    expect(columnOptionsFor('uuidEncrypted')).toMatchObject({
      name: 'uuid_encrypted',
      type: 'text',
      nullable: true,
    });
  });

  it('defaults status to active and checks it against UserStatus', () => {
    expect(columnOptionsFor('status')).toMatchObject({
      type: 'varchar',
      length: 20,
      default: UserStatus.ACTIVE,
    });
    expect(
      checks.find(
        (check) =>
          check.target === Identities && check.name === 'chk_identities_status',
      ),
    ).toMatchObject({
      expression: USER_STATUS_CHECK_SQL,
    });
  });
});
