import { IsEnum } from 'class-validator';
import { UserAccountStatus } from '../entities/user.entity';

export class UpdateUserStatusDto {
  @IsEnum(UserAccountStatus)
  accountStatus: UserAccountStatus;
}
