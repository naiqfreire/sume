import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDate,
  IsNumber,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class SampleItemDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  clientSampleId!: string;

  @IsNumber()
  @Min(0)
  @Max(14)
  ph!: number;

  @IsNumber()
  @Min(0)
  aluminum!: number;

  @IsNumber()
  @Min(0)
  calcium!: number;

  @IsNumber()
  @Min(0)
  magnesium!: number;

  @IsNumber()
  @Min(0)
  potassium!: number;

  @IsNumber()
  @Min(0)
  phosphorus!: number;

  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude!: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude!: number;

  @Type(() => Date)
  @IsDate()
  collectedAt!: Date;
}

export class CreateSampleBatchDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => SampleItemDto)
  samples!: SampleItemDto[];
}
