
import {
  IsEmail,
  IsString,
  MinLength,
  MaxLength,
  IsDefined,
} from 'class-validator';
import { Transform } from 'class-transformer';

export class LoginUserDto {
  @IsDefined()
  @IsString()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsDefined()
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;
}
