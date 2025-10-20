export interface IMessagingClient {
  publish(topicOrQueue: string, message: string | Record<string, unknown>): Promise<void>;
  subscribe(topicOrQueue: string, handler: (message: unknown) => Promise<void> | void): Promise<void>;
  close?(): Promise<void>;
}


