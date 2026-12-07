
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';

import { User } from './user.entity';
import { ServiceCategory } from '../../services/entities/service.entity';
import { ProviderApplicationStatus } from './user.entity';

@Entity('provider_applications')
@Index(['userId'])
@Index(['status'])
export class ProviderApplication {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ length: 150 })
  businessName: string;

  @Column({
    type: 'simple-enum',
    enum: ServiceCategory,
  })
  serviceCategory: ServiceCategory;

  @Column({ type: 'text' })
  businessAddress: string;

  @Column({ type: 'text' })
  businessDescription: string;

  @Column({
    type: 'simple-enum',
    enum: ProviderApplicationStatus,
    default: ProviderApplicationStatus.PENDING,
  })
  status: ProviderApplicationStatus;

  @Column({ type: 'integer', nullable: true })
  reviewedBy: number | null;

  @Column({ type: 'datetime', nullable: true })
  reviewedAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
