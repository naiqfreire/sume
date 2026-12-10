import { Transform } from 'class-transformer';
import {
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { normalizeTaxId } from './tax-id.transform.js';

/**
 * `@IsOptional()` also skips `null`, letting `PATCH { fullName: null }` through
 * to Prisma as an invalid update (500). Skipping only `undefined` keeps absent
 * fields optional while `null` still fails `@IsString()`.
 */
const WhenPresent = (): PropertyDecorator =>
  ValidateIf((_object: unknown, value: unknown) => value !== undefined);

export class UpdateFarmerDto {
  @WhenPresent()
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  fullName?: string;

  @WhenPresent()
  @Transform(normalizeTaxId)
  @IsString()
  @Matches(/^(\d{11}|\d{14})$/, {
    message: 'taxId must be an 11-digit CPF or 14-digit CNPJ',
  })
  taxId?: string;

  @WhenPresent()
  @IsString()
  @MinLength(5)
  @MaxLength(120)
  contact?: string;

  @WhenPresent()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  propertyName?: string;
}
