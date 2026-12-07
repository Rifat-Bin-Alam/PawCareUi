import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MinLength,
  MaxLength,
  Matches,
  IsDefined,
} from 'class-validator';
import { Transform } from 'class-transformer';

export class RegisterUserDto {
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
  @Matches(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d\s])\S+$/,
    {
      message:
        'Password must contain uppercase, lowercase, number, and special character, with no spaces',
    },
  )
  password: string;

  @IsDefined()
  @IsString()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(100)
  @Matches(/^[\p{L}\p{M}]+(?:[ .'-][\p{L}\p{M}]+)*$/u, {
    message: 'Full name contains invalid characters',
  })
  fullName: string;

  @IsDefined()
  @IsString()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @Matches(/^(\+8801|8801|01)[3-9]\d{8}$/, {
    message: 'Enter a valid Bangladeshi mobile number',
  })
  phone: string;
}