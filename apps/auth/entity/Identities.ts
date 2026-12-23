import type { Relation } from 'typeorm';
import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type TenantUsers from './tenant-users';
import { UserStatus, USER_STATUS_CHECK_SQL } from './user-status.enum';

@Entity('identities')
@Check('chk_identities_status', USER_STATUS_CHECK_SQL)
export default class Identities {
  @PrimaryGeneratedColumn('uuid')
  uuid: string;

  @Column({ name: 'uuid_hash', type: 'varchar', length: 128, unique: true })
  uuidHash: string;

  @Column({ name: 'uuid_encrypted', type: 'text', nullable: true })
  uuidEncrypted?: string | null;

  @Column({
    type: 'varchar',
    length: 20,
    default: UserStatus.ACTIVE,
  })
  status: UserStatus;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany('TenantUsers', 'identity')
  tenantUsers: Relation<TenantUsers[]>;
}
