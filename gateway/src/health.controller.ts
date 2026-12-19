// CONTROLLER: GET /health -> "is the gateway up, and which routes does it know?"
import { Controller, Get } from '@nestjs/common';
import { ROUTES, SOCKET_ROUTES } from './routes';

@Controller('health')
export class HealthController {
  @Get()
  check() {
    return {
      status: 'ok',
      services: [...ROUTES, ...SOCKET_ROUTES].map((route) => route.prefix),
    };
  }
}
