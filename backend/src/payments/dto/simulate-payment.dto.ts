import { IsEnum, IsOptional, IsString } from 'class-validator';

export enum SimulatedPaymentResult {
  PAID = 'PAID',
  SUCCEEDED = 'SUCCEEDED',
  FAILED = 'FAILED',
}

export class SimulatePaymentDto {
  @IsEnum(SimulatedPaymentResult)
  result!: SimulatedPaymentResult;

  @IsOptional()
  @IsString()
  gatewayToken?: string;
}
