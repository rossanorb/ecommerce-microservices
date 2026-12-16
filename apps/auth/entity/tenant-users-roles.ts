import type { Relation } from 'typeorm';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import type Roles from './roles';
import type TenantClients from './tenant-clients';
import type TenantUsers from './tenant-users';

@Entity('tenant_user_roles')
@Unique('uq_user_role_client', ['tenantUserId', 'roleId', 'clientId'])
export default class TenantUsersRoles {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('idx_tenant_user_roles_user')
  @Column({ name: 'tenant_user_id', type: 'uuid' })
  tenantUserId: string;

  @Column({ name: 'role_id', type: 'uuid' })
  roleId: string;

  @Column({ name: 'client_id', type: 'uuid', nullable: true })
  clientId?: string | null;

  @CreateDateColumn({ name: 'assigned_at', type: 'timestamptz' })
  assignedAt: Date;

  @ManyToOne('TenantUsers', 'tenantUserRoles', {
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'tenant_user_id',
    foreignKeyConstraintName: 'tenant_user_roles_tenant_user_id_fkey',
  })
  tenantUser: Relation<TenantUsers>;

  @ManyToOne('Roles', 'tenantUserRoles', {
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'role_id',
    foreignKeyConstraintName: 'tenant_user_roles_role_id_fkey',
  })
  role: Relation<Roles>;

  @ManyToOne('TenantClients', 'tenantUserRoles', {
    nullable: true,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'client_id',
    foreignKeyConstraintName: 'tenant_user_roles_client_id_fkey',
  })
  client?: Relation<TenantClients> | null;
}
