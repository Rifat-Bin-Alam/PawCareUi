import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum UserRole {
  PET_OWNER = 'PET_OWNER',
  VETERINARIAN = 'VETERINARIAN',
  SERVICE_STAFF = 'SERVICE_STAFF',
  // Retained for backward compatibility with existing records/tests
  SERVICE_PROVIDER = 'SERVICE_PROVIDER',
  ADMIN = 'ADMIN',
}

export enum UserAccountStatus {
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
  DEACTIVATED = 'DEACTIVATED',
}

export enum ProviderApplicationStatus {
  NOT_APPLIED = 'NOT_APPLIED',
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  email: string;

  @Column()
  password: string;

  @Column()
  fullName: string;

  @Column()
  phone: string;

  @Column({
    type: 'simple-enum',
    enum: UserRole,
    default: UserRole.PET_OWNER,
  })
  role: UserRole;

  @Column({
    type: 'simple-enum',
    enum: ProviderApplicationStatus,
    default: ProviderApplicationStatus.NOT_APPLIED,
  })
  providerApplicationStatus: ProviderApplicationStatus;

  @Column({
    type: 'text',
    default: UserAccountStatus.ACTIVE,
  })
  accountStatus: UserAccountStatus;

  @Column({ default: true })
  isActive: boolean;

  @Column({ type: 'text', nullable: true })
  address: string | null;

  @Column({ type: 'text', nullable: true })
  bio: string | null;

  @Column({ type: 'text', nullable: true })
  specialty: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
