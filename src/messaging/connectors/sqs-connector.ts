import { QueueConnector, QueueConnectorConfig, QueueMessage, QueueConnectorFactory } from '../queue-interface';

export class SqsConnector implements QueueConnector {
  private isConnectedFlag = false;
  private outputHandler?: (message: QueueMessage) => Promise<void> | void;

  constructor(private config: QueueConnectorConfig) {}

  async connect(): Promise<void> {
    // Placeholder: actual SQS connection will be implemented in step 3 with Localstack
    this.isConnectedFlag = true;
  }

  async disconnect(): Promise<void> {
    this.isConnectedFlag = false;
  }

  get isConnected(): boolean {
    return this.isConnectedFlag;
  }

  async publishToInput(message: QueueMessage): Promise<void> {
    // Placeholder: actual SQS publish to input queue
    console.log(`[SQS] Publishing to input queue ${this.getInputQueueName()}:`, message);
  }

  async subscribeToOutput(handler: (message: QueueMessage) => Promise<void> | void): Promise<void> {
    this.outputHandler = handler;
    // Placeholder: actual SQS long polling subscription to output queue
    console.log(`[SQS] Subscribed to output queue ${this.getOutputQueueName()}`);
  }

  async unsubscribeFromOutput(): Promise<void> {
    this.outputHandler = undefined;
    console.log(`[SQS] Unsubscribed from output queue ${this.getOutputQueueName()}`);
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

export class SqsConnectorFactory implements QueueConnectorFactory {
  async createConnector(config: QueueConnectorConfig): Promise<QueueConnector> {
    return new SqsConnector(config);
  }
}

// Export factory function for dynamic loading
export function createConnector(config: QueueConnectorConfig): Promise<QueueConnector> {
  const factory = new SqsConnectorFactory();
  return factory.createConnector(config);
}
