import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { QueueLoader, QueueProvider } from './queue-loader';
import { QueueMessage } from './queue-interface';

@Injectable()
export class QueueService {
  private readonly logger = new Logger(QueueService.name);
  private messageCache: Map<string, QueueMessage[]> = new Map();
  private queueLoads: Map<string, number> = new Map();
  private queueHealth: Map<string, boolean> = new Map();

  constructor(private readonly queueLoader: QueueLoader) {}

  async publishMessage(providerName: string, message: QueueMessage): Promise<void> {
    const provider = this.queueLoader.getProvider(providerName);
    if (!provider) {
      throw new NotFoundException(`Provider ${providerName} not found`);
    }

    try {
      await provider.connector.publishToInput(message);
      this.updateQueueLoad(providerName, 1);
      this.queueHealth.set(providerName, true);
      this.logger.log(`Published message to ${providerName} input queue`);
    } catch (error) {
      this.queueHealth.set(providerName, false);
      this.logger.error(`Failed to publish to ${providerName}:`, error);
      throw error;
    }
  }

  async subscribeToProvider(providerName: string): Promise<void> {
    const provider = this.queueLoader.getProvider(providerName);
    if (!provider) {
      throw new NotFoundException(`Provider ${providerName} not found`);
    }

    await provider.connector.subscribeToOutput(async (message) => {
      // Cache message for client retrieval
      if (!this.messageCache.has(providerName)) {
        this.messageCache.set(providerName, []);
      }
      this.messageCache.get(providerName)!.push(message);
      this.logger.log(`Received message from ${providerName} output queue`);
    });
  }

  async getMessages(providerName: string): Promise<QueueMessage[]> {
    const messages = this.messageCache.get(providerName) || [];
    // Clear cache after retrieval (pull-based model)
    this.messageCache.set(providerName, []);
    this.updateQueueLoad(providerName, -messages.length);
    return messages;
  }

  async getMessage(providerName: string): Promise<QueueMessage | null> {
    const messages = this.messageCache.get(providerName) || [];
    if (messages.length === 0) {
      return null;
    }
    
    // Return and remove first message
    const message = messages.shift()!;
    this.messageCache.set(providerName, messages);
    return message;
  }

  async unsubscribeFromProvider(providerName: string): Promise<void> {
    const provider = this.queueLoader.getProvider(providerName);
    if (!provider) {
      throw new NotFoundException(`Provider ${providerName} not found`);
    }

    await provider.connector.unsubscribeFromOutput();
    this.logger.log(`Unsubscribed from ${providerName} output queue`);
  }

  getAvailableProviders(): string[] {
    return this.queueLoader.getAllProviders().map(p => p.name);
  }

  async healthCheck(): Promise<Record<string, boolean>> {
    return this.queueLoader.healthCheck();
  }

  // Load balancing methods
  selectLeastBusyQueue(): string | null {
    const providers = this.queueLoader.getAllProviders();
    if (providers.length === 0) return null;

    // Filter healthy queues
    const healthyProviders = providers.filter(provider => 
      this.queueHealth.get(provider.name) !== false
    );

    if (healthyProviders.length === 0) return null;

    // Find queue with minimum load
    let selectedQueue = healthyProviders[0].name;
    let minLoad = this.queueLoads.get(selectedQueue) || 0;

    for (const provider of healthyProviders) {
      const load = this.queueLoads.get(provider.name) || 0;
      if (load < minLoad) {
        minLoad = load;
        selectedQueue = provider.name;
      }
    }

    return selectedQueue;
  }

  private updateQueueLoad(queueName: string, delta: number): void {
    const currentLoad = this.queueLoads.get(queueName) || 0;
    this.queueLoads.set(queueName, Math.max(0, currentLoad + delta));
  }

  getQueueLoad(queueName: string): number {
    return this.queueLoads.get(queueName) || 0;
  }

  getQueueHealth(queueName: string): boolean {
    return this.queueHealth.get(queueName) !== false;
  }

  // Failover methods
  async handleQueueFailure(queueName: string): Promise<void> {
    this.queueHealth.set(queueName, false);
    this.logger.warn(`Queue ${queueName} marked as failed`);
    
    // Try to spin up alternative queue if available
    const availableProviders = this.queueLoader.getAllProviders();
    const alternativeProvider = availableProviders.find(p => 
      p.name !== queueName && this.queueHealth.get(p.name) !== false
    );

    if (alternativeProvider) {
      this.logger.log(`Failing over to ${alternativeProvider.name}`);
      try {
        await this.subscribeToProvider(alternativeProvider.name);
      } catch (error) {
        this.logger.error(`Failed to failover to ${alternativeProvider.name}:`, error);
      }
    }
  }

  // Publish with failover
  async publishMessageWithFailover(message: QueueMessage): Promise<void> {
    const primaryQueue = this.selectLeastBusyQueue();
    
    if (!primaryQueue) {
      throw new Error('No healthy queues available');
    }

    try {
      await this.publishMessage(primaryQueue, message);
    } catch (error) {
      this.logger.warn(`Primary queue ${primaryQueue} failed, attempting failover`);
      await this.handleQueueFailure(primaryQueue);
      
      const backupQueue = this.selectLeastBusyQueue();
      if (!backupQueue) {
        throw new Error('No backup queues available');
      }
      
      await this.publishMessage(backupQueue, message);
    }
  }
}
