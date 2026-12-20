import type { Relation } from 'typeorm';
import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type TenantUsers from './tenant-users';

@Entity('identities')
export default class Identities {
  @PrimaryGeneratedColumn('uuid')
  uuid: string;

  @Column({ name: 'uuid_hash', type: 'varchar', length: 128, unique: true })
  uuidHash: string;

  @Column({ name: 'uuid_encrypted', type: 'text', nullable: true })
  uuidEncrypted?: string | null;

  @Column({ type: 'varchar', length: 20, default: 'active' })
  status: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany('TenantUsers', 'identity')
  tenantUsers: Relation<TenantUsers[]>;
}
