import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export enum AuditDecision {
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export class AuditSampleDto {
  @IsEnum(AuditDecision)
  decision!: AuditDecision;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}
