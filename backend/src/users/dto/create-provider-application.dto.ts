
import {
  IsEnum,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

import { ServiceCategory } from '../../services/entities/service.entity';

export class CreateProviderApplicationDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(150)
  businessName: string;

  @IsEnum(ServiceCategory)
  serviceCategory: ServiceCategory;

  @IsString()
  @IsNotEmpty()
  @MinLength(5)
  @MaxLength(500)
  businessAddress: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(20)
  @MaxLength(2000)
  businessDescription: string;
}
