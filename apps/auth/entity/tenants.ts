import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import type Roles from './roles';
import type TenantDomains from './tenant-domains';
import type TenantUsers from './tenant-users';

@Entity('tenants')
export default class Tenants {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 100, unique: true })
  slug: string;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Column({ type: 'varchar', length: 20, default: 'active' })
  status: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany('TenantUsers', 'tenant')
  tenantUsers: Relation<TenantUsers[]>;

  @OneToMany('Roles', 'tenant')
  roles: Relation<Roles[]>;

  @OneToMany('TenantDomains', 'tenant')
  tenantDomains: Relation<TenantDomains[]>;
}
