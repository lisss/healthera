import { Injectable, Logger } from '@nestjs/common';
import { QueueService } from '../messaging/queue-service';
import { QueueLoader } from '../messaging/queue-loader';
import { ClientRequest, ServerResponse } from './integration.controller';

@Injectable()
export class IntegrationService {
  private readonly logger = new Logger(IntegrationService.name);

  constructor(
    private readonly queueService: QueueService,
    private readonly queueLoader: QueueLoader,
  ) {
    this.startMessageProcessing();
  }

  private async startMessageProcessing(): Promise<void> {
    // Subscribe to all available output queues
    const providers = this.queueLoader.getAllProviders();
    
    for (const provider of providers) {
      try {
        await this.queueService.subscribeToProvider(provider.name);
        this.logger.log(`Subscribed to output queue: ${provider.name}`);
      } catch (error) {
        this.logger.error(`Failed to subscribe to ${provider.name}:`, error);
      }
    }

    // Start processing messages from output queues
    this.processOutputMessages();
  }

  private async processOutputMessages(): Promise<void> {
    const providers = this.queueLoader.getAllProviders();
    
    for (const provider of providers) {
      this.processProviderMessages(provider.name);
    }
  }

  private async processProviderMessages(providerName: string): Promise<void> {
    try {
      const messages = await this.queueService.getMessages(providerName);
      
      for (const message of messages) {
        if (message.body && typeof message.body === 'object' && 'type' in message.body && message.body.type === 'response') {
          const response: ServerResponse = {
            requestId: message.metadata?.correlationId as string || message.id,
            result: message.body.data,
            timestamp: message.timestamp.getTime(),
          };
          
          // TODO: Handle server response when async processing is implemented
          this.logger.log(`Processed response for request ${message.metadata?.correlationId || message.id}`);
        }
      }
    } catch (error) {
      this.logger.error(`Error processing messages from ${providerName}:`, error);
      // TODO: Handle queue failure
      this.logger.error(`Queue failure for ${providerName}`);
    }
  }

  // Simulate server processing
  async simulateServerProcessing(request: ClientRequest): Promise<ServerResponse> {
    // Simulate processing time
    await new Promise(resolve => setTimeout(resolve, Math.random() * 1000 + 500));
    
    // Simulate server response
    const response: ServerResponse = {
      requestId: request.id,
      result: {
        processed: true,
        originalData: request.data,
        serverTimestamp: Date.now(),
      },
      timestamp: Date.now(),
    };

    // Find the least busy output queue using load balancing
    const selectedQueue = this.queueService.selectLeastBusyQueue();
    if (!selectedQueue) {
      throw new Error('No healthy output queues available');
    }
    const responseMessage = {
      id: `response-${Date.now()}`,
      body: {
        type: 'response',
        data: response.result,
      },
      timestamp: new Date(response.timestamp),
      metadata: {
        correlationId: response.requestId,
      },
    };

    await this.queueService.publishMessage(selectedQueue, responseMessage);
    this.logger.log(`Published response to queue: ${selectedQueue}`);

    return response;
  }

  // Get detailed queue statistics for testing
  getQueueStatistics(): Record<string, any> {
    const providers = this.queueLoader.getAllProviders();
    const stats: Record<string, any> = {};
    
    for (const provider of providers) {
      stats[provider.name] = {
        load: this.queueService.getQueueLoad(provider.name),
        healthy: this.queueService.getQueueHealth(provider.name),
        available: true
      };
    }
    
    return stats;
  }

}
