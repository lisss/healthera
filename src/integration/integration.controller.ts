import { Controller, Post, Body, Get, Param, HttpException, HttpStatus, Inject, forwardRef } from '@nestjs/common';
import { QueueService } from '../messaging/queue-service';
import { QueueLoader } from '../messaging/queue-loader';
import { IntegrationService } from './integration.service';

export interface ClientRequest {
  id: string;
  data: any;
  timestamp: number;
}

export interface ServerResponse {
  requestId: string;
  result: any;
  timestamp: number;
}

@Controller('integration')
export class IntegrationController {
  private pendingRequests: Map<string, { resolve: Function; reject: Function }> = new Map();

  constructor(
    private readonly queueService: QueueService,
    private readonly queueLoader: QueueLoader,
    @Inject(forwardRef(() => IntegrationService))
    private readonly integrationService: IntegrationService,
  ) {}

  @Post('request')
  async handleClientRequest(@Body() request: ClientRequest): Promise<ServerResponse> {
    try {
      // Since connectors are placeholders, process immediately via integration service
      if (this.integrationService) {
        return await this.integrationService.simulateServerProcessing(request);
      }

      // Fallback: Find the least busy queue
      const selectedQueue = this.selectLeastBusyQueue();
      
      if (!selectedQueue) {
        throw new HttpException('No available queues', HttpStatus.SERVICE_UNAVAILABLE);
      }

      // Create message with request ID for correlation
      const message = {
        id: request.id,
        body: {
          type: 'request',
          data: request.data,
          correlationId: request.id,
        },
        timestamp: new Date(request.timestamp),
        metadata: {
          correlationId: request.id,
        },
      };

      // Publish to input queue with failover
      await this.queueService.publishMessageWithFailover(message);

      // Wait for response (with timeout)
      const response = await this.waitForResponse(request.id, 30000); // 30 second timeout
      
      return response;
    } catch (error) {
      throw new HttpException(
        `Request processing failed: ${error.message}`,
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Get('status')
  getStatus(): any {
    const providers = this.queueLoader.getAllProviders();
    const queueStatus = providers.map(provider => ({
      name: provider.name,
      load: this.queueService.getQueueLoad(provider.name),
      healthy: this.queueService.getQueueHealth(provider.name),
    }));

    return {
      activeQueues: queueStatus,
      pendingRequests: this.pendingRequests.size,
    };
  }

  @Get('queue-stats')
  getQueueStatistics(): any {
    if (this.integrationService) {
      return this.integrationService.getQueueStatistics();
    }
    return {};
  }

  private selectLeastBusyQueue(): string | null {
    return this.queueService.selectLeastBusyQueue();
  }


  private async waitForResponse(requestId: string, timeout: number): Promise<ServerResponse> {
    return new Promise((resolve, reject) => {
      // Set timeout
      const timeoutId = setTimeout(() => {
        this.pendingRequests.delete(requestId);
        reject(new Error('Request timeout'));
      }, timeout);

      // Store the promise resolvers
      this.pendingRequests.set(requestId, {
        resolve: (response: ServerResponse) => {
          clearTimeout(timeoutId);
          resolve(response);
        },
        reject: (error: Error) => {
          clearTimeout(timeoutId);
          reject(error);
        },
      });
    });
  }

  // This method will be called when a response is received from output queue
  public handleServerResponse(response: ServerResponse): void {
    const pending = this.pendingRequests.get(response.requestId);
    if (pending) {
      this.pendingRequests.delete(response.requestId);
      pending.resolve(response);
    }
  }

  // This method will be called when a queue becomes unavailable
  public handleQueueFailure(queueName: string): void {
    // TODO: Implement queue failover logic
    console.log(`Queue ${queueName} failed, implementing failover...`);
  }
}
