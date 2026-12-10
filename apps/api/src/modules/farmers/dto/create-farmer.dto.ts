import { Transform } from 'class-transformer';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { normalizeTaxId } from './tax-id.transform.js';

export class CreateFarmerDto {
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  fullName!: string;

  @Transform(normalizeTaxId)
  @IsString()
  @Matches(/^(\d{11}|\d{14})$/, {
    message: 'taxId must be an 11-digit CPF or 14-digit CNPJ',
  })
  taxId!: string;

  @IsString()
  @MinLength(5)
  @MaxLength(120)
  contact!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  propertyName!: string;
}
