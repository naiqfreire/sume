import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './common/prisma/prisma.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { FarmersModule } from './modules/farmers/farmers.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { ObservatoryModule } from './modules/observatory/observatory.module.js';
import { SamplesModule } from './modules/samples/samples.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../../.env'] }),
    PrismaModule,
    AuthModule,
    FarmersModule,
    SamplesModule,
    ObservatoryModule,
    HealthModule,
  ],
})
export class AppModule {}
