import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { IntegrationModule } from './integration.module';
import { QueueModule } from '../messaging/queue.module';
import { QueueLoader } from '../messaging/queue-loader';
import { QueueService } from '../messaging/queue-service';

describe('Integration Workflow E2E Tests', () => {
  let app: INestApplication;
  let queueLoader: QueueLoader;
  let queueService: QueueService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [IntegrationModule, QueueModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    queueLoader = moduleFixture.get<QueueLoader>(QueueLoader);
    queueService = moduleFixture.get<QueueService>(QueueService);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Complete Client-Server Workflow', () => {
    beforeEach(() => {
      // Reset mocks
      jest.clearAllMocks();
    });

    it('should handle complete request-response cycle with load balancing', async () => {
      // Mock multiple queue providers
      const mockProviders = [
        { name: 'sqs-queue-1', load: 2 },
        { name: 'sqs-queue-2', load: 1 },
        { name: 'rabbitmq-queue-1', load: 3 },
      ];

      jest.spyOn(queueLoader, 'getAllProviders').mockReturnValue(mockProviders as any);
      jest.spyOn(queueService, 'selectLeastBusyQueue').mockReturnValue('sqs-queue-2');
      jest.spyOn(queueService, 'publishMessageWithFailover').mockResolvedValue(undefined);
      jest.spyOn(queueService, 'getQueueLoad').mockImplementation((name) => {
        const provider = mockProviders.find(p => p.name === name);
        return provider ? provider.load : 0;
      });
      jest.spyOn(queueService, 'getQueueHealth').mockReturnValue(true);

      const clientRequest = {
        id: 'workflow-test-123',
        data: { 
          operation: 'process-payment',
          amount: 100.50,
          currency: 'USD',
          customerId: 'cust-456'
        },
        timestamp: Date.now(),
      };

      // Simulate server processing and response
      const mockResponse = {
        id: 'response-123',
        type: 'response',
        data: {
          processed: true,
          transactionId: 'txn-789',
          status: 'completed',
          originalData: clientRequest.data,
        },
        timestamp: Date.now(),
        correlationId: clientRequest.id,
      };

      // Mock the response message retrieval
      jest.spyOn(queueService, 'getMessages').mockResolvedValue([mockResponse]);

      const response = await request(app.getHttpServer())
        .post('/integration/request')
        .send(clientRequest)
        .expect(200);

      // Verify response correlation
      expect(response.body.requestId).toBe(clientRequest.id);
      expect(response.body.result.processed).toBe(true);
      expect(response.body.result.transactionId).toBe('txn-789');
      
      // Verify least busy queue was selected
      expect(queueService.selectLeastBusyQueue).toHaveBeenCalled();
      expect(queueService.publishMessageWithFailover).toHaveBeenCalledWith(
        expect.objectContaining({
          id: clientRequest.id,
          type: 'request',
          correlationId: clientRequest.id,
        })
      );
    });

    it('should handle queue failover when primary queue fails', async () => {
      const mockProviders = [
        { name: 'primary-queue', load: 0 },
        { name: 'backup-queue', load: 0 },
      ];

      jest.spyOn(queueLoader, 'getAllProviders').mockReturnValue(mockProviders as any);
      
      // Simulate primary queue failure, then backup success
      jest.spyOn(queueService, 'publishMessageWithFailover')
        .mockRejectedValueOnce(new Error('Primary queue unavailable'))
        .mockResolvedValueOnce(undefined);

      jest.spyOn(queueService, 'selectLeastBusyQueue')
        .mockReturnValueOnce('primary-queue')
        .mockReturnValueOnce('backup-queue');

      const clientRequest = {
        id: 'failover-test-456',
        data: { message: 'Failover test' },
        timestamp: Date.now(),
      };

      const mockResponse = {
        id: 'response-456',
        type: 'response',
        data: { processed: true, originalData: clientRequest.data },
        timestamp: Date.now(),
        correlationId: clientRequest.id,
      };

      jest.spyOn(queueService, 'getMessages').mockResolvedValue([mockResponse]);

      const response = await request(app.getHttpServer())
        .post('/integration/request')
        .send(clientRequest)
        .expect(200);

      expect(response.body.requestId).toBe(clientRequest.id);
      expect(response.body.result.processed).toBe(true);
    });

    it('should handle multiple concurrent requests with load distribution', async () => {
      const mockProviders = [
        { name: 'queue-1', load: 0 },
        { name: 'queue-2', load: 0 },
        { name: 'queue-3', load: 0 },
      ];

      jest.spyOn(queueLoader, 'getAllProviders').mockReturnValue(mockProviders as any);
      
      // Simulate load balancing across queues
      let queueSelectionCount = 0;
      jest.spyOn(queueService, 'selectLeastBusyQueue').mockImplementation(() => {
        const queues = ['queue-1', 'queue-2', 'queue-3'];
        return queues[queueSelectionCount++ % queues.length];
      });

      jest.spyOn(queueService, 'publishMessageWithFailover').mockResolvedValue(undefined);
      jest.spyOn(queueService, 'getQueueLoad').mockReturnValue(0);
      jest.spyOn(queueService, 'getQueueHealth').mockReturnValue(true);

      // Create multiple concurrent requests
      const requests = Array.from({ length: 6 }, (_, i) => ({
        id: `concurrent-${i}`,
        data: { message: `Request ${i}`, value: i * 10 },
        timestamp: Date.now(),
      }));

      // Mock responses for all requests
      const mockResponses = requests.map(req => ({
        id: `response-${req.id}`,
        type: 'response',
        data: { processed: true, originalData: req.data },
        timestamp: Date.now(),
        correlationId: req.id,
      }));

      jest.spyOn(queueService, 'getMessages').mockResolvedValue(mockResponses);

      const promises = requests.map(req =>
        request(app.getHttpServer())
          .post('/integration/request')
          .send(req)
      );

      const responses = await Promise.all(promises);
      
      // Verify all requests succeeded
      responses.forEach((response, index) => {
        expect(response.status).toBe(200);
        expect(response.body.requestId).toBe(requests[index].id);
        expect(response.body.result.processed).toBe(true);
      });

      // Verify load balancing occurred
      expect(queueService.selectLeastBusyQueue).toHaveBeenCalledTimes(6);
    });

    it('should return service unavailable when all queues are down', async () => {
      jest.spyOn(queueLoader, 'getAllProviders').mockReturnValue([]);
      jest.spyOn(queueService, 'selectLeastBusyQueue').mockReturnValue(null);

      const clientRequest = {
        id: 'no-queues-test',
        data: { message: 'No queues available' },
        timestamp: Date.now(),
      };

      await request(app.getHttpServer())
        .post('/integration/request')
        .send(clientRequest)
        .expect(503);
    });

    it('should handle request timeout gracefully', async () => {
      const mockProviders = [{ name: 'slow-queue', load: 0 }];
      
      jest.spyOn(queueLoader, 'getAllProviders').mockReturnValue(mockProviders as any);
      jest.spyOn(queueService, 'selectLeastBusyQueue').mockReturnValue('slow-queue');
      jest.spyOn(queueService, 'publishMessageWithFailover').mockResolvedValue(undefined);
      jest.spyOn(queueService, 'getMessages').mockResolvedValue([]); // No response

      const clientRequest = {
        id: 'timeout-test',
        data: { message: 'Timeout test' },
        timestamp: Date.now(),
      };

      // Mock a shorter timeout for testing
      const originalTimeout = setTimeout;
      jest.spyOn(global, 'setTimeout').mockImplementation((fn, delay) => {
        if (delay === 30000) {
          return originalTimeout(fn, 100); // 100ms timeout for testing
        }
        return originalTimeout(fn, delay);
      });

      await request(app.getHttpServer())
        .post('/integration/request')
        .send(clientRequest)
        .expect(500);

      // Restore original setTimeout
      jest.restoreAllMocks();
    });
  });

  describe('System Status and Monitoring', () => {
    it('should return accurate system status', async () => {
      const mockProviders = [
        { name: 'queue-1', load: 5, healthy: true },
        { name: 'queue-2', load: 2, healthy: true },
        { name: 'queue-3', load: 0, healthy: false },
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

      const response = await request(app.getHttpServer())
        .get('/integration/status')
        .expect(200);

      expect(response.body.activeQueues).toHaveLength(3);
      expect(response.body.activeQueues[0]).toEqual({
        name: 'queue-1',
        load: 5,
        healthy: true,
      });
      expect(response.body.activeQueues[2]).toEqual({
        name: 'queue-3',
        load: 0,
        healthy: false,
      });
    });
  });
});
