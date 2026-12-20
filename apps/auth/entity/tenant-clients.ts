import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';

import type { Relation } from 'typeorm';
import TenantDomains from './tenant-domains';
import type TenantUsersRoles from './tenant-users-roles';
import type Tenants from './tenants';

@Entity('tenant_clients')
export default class TenantClients {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ name: 'client_key', type: 'varchar', length: 120 })
  clientKey: string;

  @Column({ name: 'name', type: 'varchar', length: 140 })
  name: string;

  @Column({ name: 'allowed_origins', type: 'text', nullable: false })
  allowedOrigins: string;

  @Column({ name: 'redirect_uris', type: 'text', nullable: false })
  redirectUris: string;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne('Tenants', 'tenantClients', {
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'tenant_id',
    foreignKeyConstraintName: 'tenant_clients_tenant_id_fkey',
  })
  tenant: Relation<Tenants>;

  @OneToMany('TenantDomains', 'tenantClient', {
    onDelete: 'CASCADE',
  })
  tenantDomains: Relation<TenantDomains>;

  @OneToMany('TenantUsersRoles', 'client')
  tenantUserRoles: Relation<TenantUsersRoles[]>;
}
