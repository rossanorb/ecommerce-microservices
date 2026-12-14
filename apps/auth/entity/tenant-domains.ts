import type { Relation } from 'typeorm';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type Tenants from './tenants';

@Entity('tenant_domains')
export default class TenantDomains {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ name: 'client_id', type: 'uuid', nullable: true })
  clientId?: string | null;

  @Column({ name: 'domain', type: 'varchar', length: 255, unique: true })
  domain: string;

  @Column({ name: 'is_primary', type: 'bool', default: false })
  isPrimary: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne('Tenants', 'tenantDomains', {
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'tenant_id',
    foreignKeyConstraintName: 'tenant_domains_tenant_id_fkey',
  })
  tenant: Relation<Tenants>;
}
