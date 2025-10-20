import { Inject, Injectable } from '@nestjs/common';
import type { IMessagingClient } from './messaging.client';
import { MESSAGING_CLIENT } from './messaging.constants';

@Injectable()
export class MessagingService {
  constructor(@Inject(MESSAGING_CLIENT) private readonly client: IMessagingClient) {}

  publish(queue: string, message: string | Record<string, unknown>) {
    return this.client.publish(queue, message);
  }

  subscribe(queue: string, handler: (message: unknown) => Promise<void> | void) {
    return this.client.subscribe(queue, handler);
  }
}


