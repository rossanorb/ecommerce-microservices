import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import type Identities from './Identities.js';
import type Tenants from './tenants.js';

@Entity('tenant_users')
@Unique('uq_tenant_users_tenant_email', ['tenantId', 'emailNormalized'])
@Unique('uq_tenant_users_tenant_identity', ['tenantId', 'identityUuid'])
export default class TenantUsers {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Index('idx_tenant_users_identity')
  @Column({ name: 'identity_uuid', type: 'uuid' })
  identityUuid: string;

  @Column({ name: 'email', type: 'varchar', length: 255 })
  email: string;

  @Column({ name: 'email_normalized', type: 'varchar', length: 255 })
  emailNormalized: string;

  @Column({ name: 'password_hash', type: 'text' })
  passwordHash: string;

  @Column({ name: 'full_name', type: 'varchar', length: 180, nullable: true })
  fullName?: string | null;

  @Column({ name: 'status', type: 'varchar', length: 20, default: 'active' })
  status: string;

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
    foreignKeyConstraintName: 'tenant_users_identity_uuid_fkey',
  })
  identity: Relation<Identities>;
}
