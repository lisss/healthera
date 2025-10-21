import { Controller, Post, Get, Delete, Body, Param, Query, Logger } from '@nestjs/common';
import { QueueService } from './queue-service';
import { QueueMessage } from './queue-interface';

export class PublishMessageDto {
  providerName: string;
  message: string | Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

export class SubscribeDto {
  providerName: string;
}

@Controller('queue')
export class QueueController {
  private readonly logger = new Logger(QueueController.name);

  constructor(private readonly queueService: QueueService) {}

  @Post('publish')
  async publishMessage(@Body() publishDto: PublishMessageDto): Promise<{ success: boolean; messageId: string }> {
    const message: QueueMessage = {
      id: this.generateMessageId(),
      body: publishDto.message,
      timestamp: new Date(),
      metadata: publishDto.metadata,
    };

    await this.queueService.publishMessage(publishDto.providerName, message);
    
    return {
      success: true,
      messageId: message.id,
    };
  }

  @Post('subscribe')
  async subscribe(@Body() subscribeDto: SubscribeDto): Promise<{ success: boolean }> {
    await this.queueService.subscribeToProvider(subscribeDto.providerName);
    
    return {
      success: true,
    };
  }

  @Get('messages/:providerName')
  async getMessages(@Param('providerName') providerName: string): Promise<QueueMessage[]> {
    return this.queueService.getMessages(providerName);
  }

  @Get('message/:providerName')
  async getMessage(@Param('providerName') providerName: string): Promise<QueueMessage | null> {
    return this.queueService.getMessage(providerName);
  }

  @Delete('subscribe/:providerName')
  async unsubscribe(@Param('providerName') providerName: string): Promise<{ success: boolean }> {
    await this.queueService.unsubscribeFromProvider(providerName);
    
    return {
      success: true,
    };
  }

  @Get('providers')
  async getProviders(): Promise<string[]> {
    return this.queueService.getAvailableProviders();
  }

  @Get('health')
  async healthCheck(): Promise<Record<string, boolean>> {
    return this.queueService.healthCheck();
  }

  private generateMessageId(): string {
    return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
