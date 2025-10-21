import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { QueueService } from './messaging/queue-service';
import { QueueLoader } from './messaging/queue-loader';

describe('AppController', () => {
  let appController: AppController;
  let queueService: QueueService;
  let queueLoader: QueueLoader;

  beforeEach(async () => {
    const mockQueueService = {
      publishMessage: jest.fn(),
      subscribeToProvider: jest.fn(),
      getMessages: jest.fn(),
      getMessage: jest.fn(),
      unsubscribeFromProvider: jest.fn(),
      getAvailableProviders: jest.fn(),
      healthCheck: jest.fn(),
    };

    const mockQueueLoader = {
      loadProviders: jest.fn(),
      shutdown: jest.fn(),
      getProvider: jest.fn(),
      getAllProviders: jest.fn(),
      healthCheck: jest.fn(),
    };

    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        { provide: QueueService, useValue: mockQueueService },
        { provide: QueueLoader, useValue: mockQueueLoader },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
    queueService = app.get<QueueService>(QueueService);
    queueLoader = app.get<QueueLoader>(QueueLoader);
  });

  describe('health check', () => {
    it('should return system health status', async () => {
      const mockHealthStatus = { 
        'test-provider': true,
        'system': true 
      };
      jest.spyOn(queueService, 'healthCheck').mockResolvedValue(mockHealthStatus);

      const result = await appController.getHealth();

      expect(queueService.healthCheck).toHaveBeenCalled();
      expect(result).toEqual(mockHealthStatus);
    });
  });

  describe('queue operations', () => {
    it('should get available providers', async () => {
      const mockProviders = ['provider1', 'provider2'];
      jest.spyOn(queueService, 'getAvailableProviders').mockReturnValue(mockProviders);

      const result = await appController.getProviders();

      expect(queueService.getAvailableProviders).toHaveBeenCalled();
      expect(result).toEqual(mockProviders);
    });
  });
});
