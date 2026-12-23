import type { Relation } from 'typeorm';
import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import type Identities from './Identities';
import type TenantUsersRoles from './tenant-users-roles';
import type Tenants from './tenants';
import { UserStatus, USER_STATUS_CHECK_SQL } from './user-status.enum';

@Entity('tenant_users')
@Check('chk_tenant_users_status', USER_STATUS_CHECK_SQL)
@Unique('uq_tenant_users_tenant_email', ['tenantId', 'emailNormalized'])
@Unique('uq_tenant_users_tenant_identity', ['tenantId', 'identity_uuid'])
export default class TenantUsers {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Index('idx_tenant_users_identity')
  @Column({ name: 'identity_uuid', type: 'uuid' })
  identity_uuid: string;

  @Column({ name: 'email', type: 'varchar', length: 255 })
  email: string;

  @Column({ name: 'email_normalized', type: 'varchar', length: 255 })
  emailNormalized: string;

  @Column({ name: 'password_hash', type: 'text' })
  passwordHash: string;

  @Column({
    name: 'action_token_hash',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  actionTokenHash?: string | null;

  @Column({ name: 'full_name', type: 'varchar', length: 180, nullable: true })
  fullName?: string | null;

  @Column({
    name: 'status',
    type: 'varchar',
    length: 20,
    default: UserStatus.ACTIVE,
  })
  status: UserStatus;

  @Column({ name: 'last_login_at', type: 'timestamptz', nullable: true })
  lastLoginAt?: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @ManyToOne('Tenants', 'tenantUsers', {
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'tenant_id',
    foreignKeyConstraintName: 'tenant_users_tenant_id_fkey',
  })
  tenant: Relation<Tenants>;

  @ManyToOne('Identities', 'tenantUsers', {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'identity_uuid',
    referencedColumnName: 'uuid',
    foreignKeyConstraintName: 'tenant_users_identity_uuid_fkey',
  })
  identity: Relation<Identities>;

  @OneToMany('TenantUsersRoles', 'tenantUser')
  tenantUserRoles: Relation<TenantUsersRoles[]>;
}
