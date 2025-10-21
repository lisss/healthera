export interface QueueMessage {
  id: string;
  body: string | Record<string, unknown>;
  timestamp: Date;
  metadata?: Record<string, unknown>;
}

export interface QueueConnection {
  isConnected: boolean;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
}

export interface QueueConnector extends QueueConnection {
  // Input queue (publish messages to external service)
  publishToInput(message: QueueMessage): Promise<void>;
  
  // Output queue (subscribe to messages from external service)
  subscribeToOutput(handler: (message: QueueMessage) => Promise<void> | void): Promise<void>;
  unsubscribeFromOutput(): Promise<void>;
  
  // Queue management
  getInputQueueName(): string;
  getOutputQueueName(): string;
  
  // Health check
  healthCheck(): Promise<boolean>;
}

export interface QueueConnectorFactory {
  createConnector(config: QueueConnectorConfig): Promise<QueueConnector>;
}

export interface QueueConnectorConfig {
  provider: string;
  inputQueueName: string;
  outputQueueName: string;
  connectionString?: string;
  region?: string;
  credentials?: {
    accessKeyId?: string;
    secretAccessKey?: string;
  };
  [key: string]: unknown;
}
