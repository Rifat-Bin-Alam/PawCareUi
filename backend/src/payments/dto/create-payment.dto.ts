import {
  IsInt,
  IsPositive,
  IsString,
  IsOptional,
  Length,
  Matches,
} from 'class-validator';

export class CreatePaymentDto {
  @IsInt()
  @IsPositive()
  bookingId!: number;

  @IsOptional()
  @IsString()
  @Length(3, 3)
  @Matches(/^[A-Z]{3}$/)
  currency?: string;

  @IsOptional()
  @IsString()
  method?: string;
}
