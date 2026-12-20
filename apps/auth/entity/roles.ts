import type { Relation } from 'typeorm';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import type TenantUsersRoles from './tenant-users-roles';
import type Tenants from './tenants';

@Entity('roles')
@Unique('uq_roles_tenant_code', ['tenantId', 'code'])
export default class Roles {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ name: 'code', type: 'varchar', length: 100 })
  code: string;

  @Column({ name: 'name', type: 'varchar', length: 150 })
  name: string;

  @Column({ name: 'description', type: 'text', nullable: true })
  description?: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne('Tenants', 'roles', {
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'tenant_id',
    foreignKeyConstraintName: 'roles_tenant_id_fkey',
  })
  tenant: Relation<Tenants>;

  @OneToMany('TenantUsersRoles', 'role')
  tenantUserRoles: Relation<TenantUsersRoles[]>;
}
