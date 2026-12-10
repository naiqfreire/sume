import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { FarmersController } from './farmers.controller.js';
import { FarmersService } from './farmers.service.js';

@Module({
  imports: [AuthModule],
  controllers: [FarmersController],
  providers: [FarmersService],
})
export class FarmersModule {}
