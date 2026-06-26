import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

@ApiTags('health')
@Controller()
export class AppController {
  @Get('health')
  @ApiOperation({ summary: 'Sog\'liq tekshiruvi' })
  health() {
    return { status: 'ok', service: 'osago-backend', time: new Date().toISOString() };
  }
}
