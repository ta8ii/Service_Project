// The root module. The gateway has no database: its only controller is /health.
// Everything under /api is handled by the proxies in main.ts.
import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';

@Module({
  controllers: [HealthController],
})
export class AppModule {}
