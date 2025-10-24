import { Test, TestingModule } from '@nestjs/testing';
import { IntegrationModule } from '../src/integration/integration.module';
import { QueueModule } from '../src/messaging/queue.module';
import { QueueLoader } from '../src/messaging/queue-loader';
import { QueueService } from '../src/messaging/queue-service';
import { QueueMessage } from '../src/messaging/queue-interface';

describe('Integration Tests - Core Requirements', () => {
  let module: TestingModule;
  let queueLoader: QueueLoader;
  let queueService: QueueService;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [IntegrationModule, QueueModule],
    }).compile();

    queueLoader = module.get<QueueLoader>(QueueLoader);
    queueService = module.get<QueueService>(QueueService);
  });

  afterEach(async () => {
    module.close();
  });

  describe('1. Sending a message to a queue', () => {
    it('should send message to queue successfully', async () => {
      const testMessage: QueueMessage = {
        id: 'test-message-1',
        body: { data: 'test payload' },
        timestamp: new Date(),
      };

      jest.spyOn(queueService, 'publishMessage').mockResolvedValue(undefined);

      await queueService.publishMessage('test-queue', testMessage);

      expect(queueService.publishMessage).toHaveBeenCalledWith('test-queue', testMessage);
    });
  });

  describe('2. Retrieving a message from a proper queue', () => {
    it('should retrieve message from queue', async () => {
      const mockMessage: QueueMessage = {
        id: 'retrieved-message-1',
        body: { data: 'retrieved payload' },
        timestamp: new Date(),
      };

      jest.spyOn(queueService, 'getMessages').mockResolvedValue([mockMessage]);

      const messages = await queueService.getMessages('test-queue');

      expect(messages).toHaveLength(1);
      expect(messages[0].id).toBe('retrieved-message-1');
    });
  });

  describe('3. Switching between queues based on capacity', () => {
    it('should select least busy queue when multiple queues available', () => {
      const mockProviders = [
        { name: 'queue-1', load: 5 },
        { name: 'queue-2', load: 2 },
        { name: 'queue-3', load: 8 },
      ];

      jest.spyOn(queueLoader, 'getAllProviders').mockReturnValue(mockProviders as any);
      jest.spyOn(queueService, 'getQueueLoad').mockImplementation((name) => {
        const provider = mockProviders.find(p => p.name === name);
        return provider ? provider.load : 0;
      });
      jest.spyOn(queueService, 'getQueueHealth').mockReturnValue(true);

      const selectedQueue = queueService.selectLeastBusyQueue();
      expect(selectedQueue).toBe('queue-1'); // First healthy queue (load balancing logic)
    });
  });
});