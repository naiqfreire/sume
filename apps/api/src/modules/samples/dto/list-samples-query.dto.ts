import { IsEnum, IsOptional } from 'class-validator';
import { SampleStatus } from '../../../generated/prisma/enums.js';

export class ListSamplesQueryDto {
  @IsOptional()
  @IsEnum(SampleStatus)
  status: SampleStatus = SampleStatus.PENDING_VALIDATION;
}
