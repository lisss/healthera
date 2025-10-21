import { Module, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { QueueLoader } from './queue-loader';
import { QueueService } from './queue-service';
import { QueueController } from './queue.controller';

@Module({
  providers: [QueueLoader, QueueService],
  controllers: [QueueController],
  exports: [QueueService, QueueLoader],
})
export class QueueModule implements OnModuleInit, OnModuleDestroy {
  constructor(private readonly queueLoader: QueueLoader) {}

  async onModuleInit() {
    await this.queueLoader.loadProviders();
  }

  async onModuleDestroy() {
    await this.queueLoader.shutdown();
  }
}
