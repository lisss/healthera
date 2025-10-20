import { IMessagingClient } from '../../src/messaging/messaging.client';

class CustomClient implements IMessagingClient {
  constructor(private readonly options?: any) {}
  async publish(topicOrQueue: string, message: any): Promise<void> {
    void topicOrQueue;
    void message;
    void this.options;
  }
  async subscribe(topicOrQueue: string, handler: (message: unknown) => Promise<void> | void): Promise<void> {
    void topicOrQueue;
    void handler;
  }
}

export function createMessagingClient(options?: unknown): IMessagingClient {
  return new CustomClient(options);
}


