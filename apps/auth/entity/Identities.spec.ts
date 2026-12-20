import { getMetadataArgsStorage } from 'typeorm';
import Identities from './Identities';

describe('Identities entity', () => {
  const columns = getMetadataArgsStorage().columns;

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
});
