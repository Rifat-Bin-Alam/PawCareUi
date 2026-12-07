import { IsString, MaxLength, MinLength } from 'class-validator';

export class RequestRefundDto {
  @IsString()
  @MinLength(5)
  @MaxLength(1000)
  reason: string;
}