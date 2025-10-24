import { Test, TestingModule } from '@nestjs/testing';
import { QueueController, PublishMessageDto } from '../src/messaging/queue.controller';
import { QueueService } from '../src/messaging/queue-service';

describe('QueueController', () => {
  let controller: QueueController;
  let queueService: QueueService;

  beforeEach(async () => {
    const mockQueueService = {
      publishMessage: jest.fn(),
      getMessages: jest.fn(),
      healthCheck: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [QueueController],
      providers: [
        { provide: QueueService, useValue: mockQueueService },
      ],
    }).compile();

    controller = module.get<QueueController>(QueueController);
    queueService = module.get<QueueService>(QueueService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('publishMessage', () => {
    it('should publish a message successfully', async () => {
      const publishDto: PublishMessageDto = {
        providerName: 'test-provider',
        message: 'test message',
        metadata: { source: 'test' },
      };

      jest.spyOn(queueService, 'publishMessage').mockResolvedValue(undefined);

      const result = await controller.publishMessage(publishDto);

      expect(queueService.publishMessage).toHaveBeenCalledWith(
        'test-provider',
        expect.objectContaining({
          id: expect.any(String),
          body: 'test message',
          timestamp: expect.any(Date),
          metadata: { source: 'test' },
        }),
      );
      expect(result.success).toBe(true);
    });
  });

  describe('getMessages', () => {
    it('should retrieve messages for a provider', async () => {
      const mockMessages = [
        {
          id: 'msg1',
          body: 'message 1',
          timestamp: new Date(),
          metadata: {},
        },
      ];

      jest.spyOn(queueService, 'getMessages').mockResolvedValue(mockMessages);

      const result = await controller.getMessages('test-provider');

      expect(queueService.getMessages).toHaveBeenCalledWith('test-provider');
      expect(result).toEqual(mockMessages);
    });
  });

  describe('healthCheck', () => {
    it('should return health status of all providers', async () => {
      const mockHealthStatus = {
        'provider1': true,
        'provider2': false,
      };
      jest.spyOn(queueService, 'healthCheck').mockResolvedValue(mockHealthStatus);

      const result = await controller.healthCheck();

      expect(queueService.healthCheck).toHaveBeenCalled();
      expect(result).toEqual(mockHealthStatus);
    });
  });
});