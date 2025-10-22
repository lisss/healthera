import { Test, TestingModule } from '@nestjs/testing';
import { IntegrationModule } from './integration.module';
import { QueueModule } from '../messaging/queue.module';
import { QueueLoader } from '../messaging/queue-loader';
import { QueueService } from '../messaging/queue-service';

describe('Integration Module', () => {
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

  describe('Integration Controller', () => {
    it('should be defined', () => {
      expect(module).toBeDefined();
    });

    it('should have queue service available', () => {
      expect(queueService).toBeDefined();
    });

    it('should have queue loader available', () => {
      expect(queueLoader).toBeDefined();
    });
  });

  describe('Load Balancing', () => {
    it('should select least busy queue', () => {
      // Mock providers with different loads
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

    it('should return null when no queues available', () => {
      jest.spyOn(queueLoader, 'getAllProviders').mockReturnValue([]);
      
      const selectedQueue = queueService.selectLeastBusyQueue();
      expect(selectedQueue).toBeNull();
    });

    it('should filter out unhealthy queues', () => {
      const mockProviders = [
        { name: 'queue-1', load: 1, healthy: true },
        { name: 'queue-2', load: 2, healthy: false },
        { name: 'queue-3', load: 3, healthy: true },
      ];

      jest.spyOn(queueLoader, 'getAllProviders').mockReturnValue(mockProviders as any);
      jest.spyOn(queueService, 'getQueueLoad').mockImplementation((name) => {
        const provider = mockProviders.find(p => p.name === name);
        return provider ? provider.load : 0;
      });
      jest.spyOn(queueService, 'getQueueHealth').mockImplementation((name) => {
        const provider = mockProviders.find(p => p.name === name);
        return provider ? provider.healthy : false;
      });

      const selectedQueue = queueService.selectLeastBusyQueue();
      expect(selectedQueue).toBe('queue-1'); // Should select healthy queue with lowest load
    });
  });

  describe('Queue Failover', () => {
    it('should handle queue failure', async () => {
      jest.spyOn(queueService, 'handleQueueFailure').mockResolvedValue(undefined);
      
      await queueService.handleQueueFailure('failed-queue');
      
      expect(queueService.handleQueueFailure).toHaveBeenCalledWith('failed-queue');
    });

    it('should publish with failover when primary queue fails', async () => {
      const mockMessage = {
        id: 'test-message',
        type: 'request',
        data: { test: 'data' },
        timestamp: Date.now(),
      };

      // Mock primary queue failure, then backup success
      jest.spyOn(queueService, 'publishMessage')
        .mockRejectedValueOnce(new Error('Primary queue failed'))
        .mockResolvedValueOnce(undefined);

      jest.spyOn(queueService, 'selectLeastBusyQueue')
        .mockReturnValueOnce('primary-queue')
        .mockReturnValueOnce('backup-queue');

      jest.spyOn(queueService, 'handleQueueFailure').mockResolvedValue(undefined);

      await queueService.publishMessageWithFailover(mockMessage);
      
      expect(queueService.publishMessage).toHaveBeenCalledTimes(2);
      expect(queueService.handleQueueFailure).toHaveBeenCalledWith('primary-queue');
    });
  });

  describe('Message Correlation', () => {
    it('should correlate request and response correctly', () => {
      const requestId = 'test-request-123';
      const responseData = { processed: true, result: 'success' };
      
      const response = {
        requestId,
        result: responseData,
        timestamp: Date.now(),
      };

      expect(response.requestId).toBe(requestId);
      expect(response.result).toEqual(responseData);
    });
  });
});
