import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { SampleH3Service } from './sample-h3.service.js';
import { SamplesController } from './samples.controller.js';
import { SamplesService } from './samples.service.js';

@Module({
  imports: [AuthModule],
  controllers: [SamplesController],
  providers: [SamplesService, SampleH3Service],
})
export class SamplesModule {}
