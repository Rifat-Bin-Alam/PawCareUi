import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class ReviewRefundDto {
  @IsIn(['APPROVE', 'REJECT'])
  decision: 'APPROVE' | 'REJECT';

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}