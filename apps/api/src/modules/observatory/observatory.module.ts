import { Module } from '@nestjs/common';
import { ObservatoryController } from './observatory.controller.js';
import { ObservatoryService } from './observatory.service.js';

@Module({
  controllers: [ObservatoryController],
  providers: [ObservatoryService],
})
export class ObservatoryModule {}
