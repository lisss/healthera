import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { QueueLoader, QueueProvider } from './queue-loader';
import { QueueMessage } from './queue-interface';

@Injectable()
export class QueueService {
  private readonly logger = new Logger(QueueService.name);
  private messageCache: Map<string, QueueMessage[]> = new Map();

  constructor(private readonly queueLoader: QueueLoader) {}

  async publishMessage(providerName: string, message: QueueMessage): Promise<void> {
    const provider = this.queueLoader.getProvider(providerName);
    if (!provider) {
      throw new NotFoundException(`Provider ${providerName} not found`);
    }

    await provider.connector.publishToInput(message);
    this.logger.log(`Published message to ${providerName} input queue`);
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
}
