import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { QueueService } from './messaging/queue-service';

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly queueService: QueueService,
  ) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('health')
  async getHealth(): Promise<Record<string, boolean>> {
    return this.queueService.healthCheck();
  }

  @Get('providers')
  getProviders(): string[] {
    return this.queueService.getAvailableProviders();
  }
}
