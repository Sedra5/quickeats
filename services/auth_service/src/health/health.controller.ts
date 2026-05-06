import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  check() {
    try {
      return {
        status: 'ok',
        service: 'auth_service',
        timestamp: new Date().toISOString(),
      };
    } catch {
      return {
        status: 'error',
        service: 'auth_service',
        timestamp: new Date().toISOString(),
      };
    }
  }
}
