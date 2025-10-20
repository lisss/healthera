import { Test } from '@nestjs/testing';
import { MessagingModule } from './messaging.module';
import { MESSAGING_CLIENT } from './messaging.constants';
import { MessagingService } from './messaging.service';
import path from 'path';
import * as Dyn from './dynamic-import';
import * as CustomProvider from './__fixtures__/custom-provider';

describe('MessagingModule dynamic provider selection', () => {
  it('supports ANY provider via dynamic import without code changes', async () => {
    // Use a local test fixture which exports a factory returning a mock client
    jest.spyOn(Dyn, 'dynamicImport').mockResolvedValue(CustomProvider as any);
    const moduleRef = await Test.createTestingModule({
      imports: [
        MessagingModule.forRoot({
          provider: 'custom',
          providerPackagePath: 'ignored-by-mock',
          providerExportName: 'createMessagingClient',
          providerOptionsJson: JSON.stringify({ foo: 'bar' }),
        }),
      ],
    }).compile();

    const client = moduleRef.get<any>(MESSAGING_CLIENT);
    expect(typeof client.publish).toBe('function');
    expect(typeof client.subscribe).toBe('function');
  });

  it('throws a helpful error if no dynamic provider is configured', async () => {
    await expect(
      Test.createTestingModule({
        imports: [MessagingModule.forRoot({})],
      }).compile(),
    ).rejects.toThrow(/No dynamic provider configured/);
  });
});

describe('MessagingService delegation', () => {
  it('forwards publish and subscribe to the selected client', async () => {
    const mockClient = {
      publish: jest.fn(async () => {}),
      subscribe: jest.fn(async () => {}),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [MessagingModule.forRoot({})],
      providers: [MessagingService],
    })
      .overrideProvider(MESSAGING_CLIENT)
      .useValue(mockClient)
      .compile();

    const service = moduleRef.get(MessagingService);
    await service.publish('queue-1', { hello: 'world' });
    await service.subscribe('queue-1', async () => {});

    expect(mockClient.publish).toHaveBeenCalledWith('queue-1', { hello: 'world' });
    expect(mockClient.subscribe).toHaveBeenCalled();
  });
});


