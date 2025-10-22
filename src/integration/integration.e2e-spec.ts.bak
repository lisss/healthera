import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { IntegrationModule } from './integration.module';
import { QueueModule } from '../messaging/queue.module';
import { QueueLoader } from '../messaging/queue-loader';
import { QueueService } from '../messaging/queue-service';

describe('Integration E2E Tests', () => {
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

  describe('Client Request Processing', () => {
    it('should process a client request and return server response', async () => {
      const clientRequest = {
        id: 'test-request-1',
        data: { message: 'Hello from client', value: 42 },
        timestamp: Date.now(),
      };

      // Mock queue operations
      jest.spyOn(queueService, 'publishMessage').mockResolvedValue(undefined);
      jest.spyOn(queueService, 'subscribeToProvider').mockResolvedValue(undefined);
      jest.spyOn(queueService, 'getMessages').mockResolvedValue([]);

      const response = await request(app.getHttpServer())
        .post('/integration/request')
        .send(clientRequest)
        .expect(200);

      expect(response.body).toHaveProperty('requestId', clientRequest.id);
      expect(response.body).toHaveProperty('result');
      expect(response.body).toHaveProperty('timestamp');
    });

    it('should handle multiple concurrent requests', async () => {
      const requests = Array.from({ length: 5 }, (_, i) => ({
        id: `concurrent-request-${i}`,
        data: { message: `Request ${i}`, value: i },
        timestamp: Date.now(),
      }));

      // Mock queue operations
      jest.spyOn(queueService, 'publishMessage').mockResolvedValue(undefined);
      jest.spyOn(queueService, 'subscribeToProvider').mockResolvedValue(undefined);
      jest.spyOn(queueService, 'getMessages').mockResolvedValue([]);

      const promises = requests.map(req =>
        request(app.getHttpServer())
          .post('/integration/request')
          .send(req)
      );

      const responses = await Promise.all(promises);
      
      responses.forEach((response, index) => {
        expect(response.status).toBe(200);
        expect(response.body.requestId).toBe(requests[index].id);
      });
    });

    it('should return service unavailable when no queues are available', async () => {
      // Mock empty providers
      jest.spyOn(queueLoader, 'getAllProviders').mockReturnValue([]);

      const clientRequest = {
        id: 'test-request-no-queues',
        data: { message: 'Test message' },
        timestamp: Date.now(),
      };

      await request(app.getHttpServer())
        .post('/integration/request')
        .send(clientRequest)
        .expect(503);
    });
  });

  describe('Queue Load Balancing', () => {
    it('should select least busy queue', async () => {
      // Mock multiple providers with different loads
      const mockProviders = [
        { name: 'queue-1', load: 5 },
        { name: 'queue-2', load: 2 },
        { name: 'queue-3', load: 8 },
      ];

      jest.spyOn(queueLoader, 'getAllProviders').mockReturnValue(mockProviders as any);
      jest.spyOn(queueService, 'publishMessage').mockResolvedValue(undefined);

      const clientRequest = {
        id: 'load-balance-test',
        data: { message: 'Load balance test' },
        timestamp: Date.now(),
      };

      await request(app.getHttpServer())
        .post('/integration/request')
        .send(clientRequest)
        .expect(200);

      // Verify that the least busy queue (queue-2) was selected
      expect(queueService.publishMessage).toHaveBeenCalledWith('queue-2', expect.any(Object));
    });
  });

  describe('Queue Failover', () => {
    it('should handle queue failure and failover', async () => {
      const mockProviders = [
        { name: 'primary-queue' },
        { name: 'backup-queue' },
      ];

      jest.spyOn(queueLoader, 'getAllProviders').mockReturnValue(mockProviders as any);
      
      // Simulate primary queue failure
      jest.spyOn(queueService, 'publishMessage')
        .mockRejectedValueOnce(new Error('Queue unavailable'))
        .mockResolvedValueOnce(undefined);

      const clientRequest = {
        id: 'failover-test',
        data: { message: 'Failover test' },
        timestamp: Date.now(),
      };

      // Should succeed with backup queue
      await request(app.getHttpServer())
        .post('/integration/request')
        .send(clientRequest)
        .expect(200);
    });
  });

  describe('Message Correlation', () => {
    it('should correlate request and response correctly', async () => {
      const clientRequest = {
        id: 'correlation-test-123',
        data: { message: 'Correlation test' },
        timestamp: Date.now(),
      };

      // Mock successful queue operations
      jest.spyOn(queueService, 'publishMessage').mockResolvedValue(undefined);
      jest.spyOn(queueService, 'subscribeToProvider').mockResolvedValue(undefined);
      
      // Mock response message
      const mockResponse = {
        id: 'response-123',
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
  });

  describe('System Status', () => {
    it('should return system status', async () => {
      const mockProviders = [
        { name: 'queue-1' },
        { name: 'queue-2' },
      ];

      jest.spyOn(queueLoader, 'getAllProviders').mockReturnValue(mockProviders as any);

      const response = await request(app.getHttpServer())
        .get('/integration/status')
        .expect(200);

      expect(response.body).toHaveProperty('activeQueues');
      expect(response.body).toHaveProperty('pendingRequests');
      expect(response.body.activeQueues).toHaveLength(2);
    });
  });
});
