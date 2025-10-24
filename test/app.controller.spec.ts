import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from '../src/app.controller';
import { AppService } from '../src/app.service';
import { QueueService } from '../src/messaging/queue-service';
import { QueueLoader } from '../src/messaging/queue-loader';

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
    it('should return simple health status', async () => {
      const result = await appController.getHealth();
      expect(result).toEqual('ok');
    });
  });
});
