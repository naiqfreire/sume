import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard.js';
import { Roles } from '../../common/auth/roles.decorator.js';
import { RolesGuard } from '../../common/auth/roles.guard.js';
import type { SoilSample } from '../../generated/prisma/client.js';
import { Role } from '../../generated/prisma/enums.js';
import { AuditSampleDto } from './dto/audit-sample.dto.js';
import { CreateSampleBatchDto } from './dto/create-sample-batch.dto.js';
import { ListSamplesQueryDto } from './dto/list-samples-query.dto.js';
import { SamplesService, type BatchIngestResult } from './samples.service.js';

@Controller('samples')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SamplesController {
  constructor(private readonly samples: SamplesService) {}

  @Post('batch')
  @Roles(Role.ADMIN, Role.FIELD_AGENT)
  ingestBatch(@Body() dto: CreateSampleBatchDto): Promise<BatchIngestResult> {
    return this.samples.ingestBatch(dto);
  }

  @Get()
  @Roles(Role.ADMIN)
  listQueue(@Query() query: ListSamplesQueryDto): Promise<SoilSample[]> {
    return this.samples.listQueue(query.status);
  }

  @Patch(':id/audit')
  @Roles(Role.ADMIN)
  audit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AuditSampleDto,
  ): Promise<SoilSample> {
    return this.samples.audit(id, dto);
  }
}
