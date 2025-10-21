import { QueueConnector, QueueConnectorConfig, QueueMessage, QueueConnectorFactory } from '../queue-interface';

export class RabbitMqConnector implements QueueConnector {
  private isConnectedFlag = false;
  private outputHandler?: (message: QueueMessage) => Promise<void> | void;

  constructor(private config: QueueConnectorConfig) {}

  async connect(): Promise<void> {
    // Placeholder: actual RabbitMQ connection will be implemented later
    this.isConnectedFlag = true;
  }

  async disconnect(): Promise<void> {
    this.isConnectedFlag = false;
  }

  get isConnected(): boolean {
    return this.isConnectedFlag;
  }

  async publishToInput(message: QueueMessage): Promise<void> {
    // Placeholder: actual RabbitMQ publish to input queue
    console.log(`[RabbitMQ] Publishing to input queue ${this.getInputQueueName()}:`, message);
  }

  async subscribeToOutput(handler: (message: QueueMessage) => Promise<void> | void): Promise<void> {
    this.outputHandler = handler;
    // Placeholder: actual RabbitMQ subscription to output queue
    console.log(`[RabbitMQ] Subscribed to output queue ${this.getOutputQueueName()}`);
  }

  async unsubscribeFromOutput(): Promise<void> {
    this.outputHandler = undefined;
    console.log(`[RabbitMQ] Unsubscribed from output queue ${this.getOutputQueueName()}`);
  }

  getInputQueueName(): string {
    return this.config.inputQueueName;
  }

  getOutputQueueName(): string {
    return this.config.outputQueueName;
  }

  async healthCheck(): Promise<boolean> {
    return this.isConnected;
  }
}

export class RabbitMqConnectorFactory implements QueueConnectorFactory {
  async createConnector(config: QueueConnectorConfig): Promise<QueueConnector> {
    return new RabbitMqConnector(config);
  }
}

// Export factory function for dynamic loading
export function createConnector(config: QueueConnectorConfig): Promise<QueueConnector> {
  const factory = new RabbitMqConnectorFactory();
  return factory.createConnector(config);
}
