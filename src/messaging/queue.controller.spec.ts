import { Test, TestingModule } from '@nestjs/testing';
import { QueueController, PublishMessageDto, SubscribeDto } from './queue.controller';
import { QueueService } from './queue-service';
import { NotFoundException } from '@nestjs/common';

describe('QueueController', () => {
  let controller: QueueController;
  let queueService: QueueService;

  beforeEach(async () => {
    const mockQueueService = {
      publishMessage: jest.fn(),
      subscribeToProvider: jest.fn(),
      unsubscribeFromProvider: jest.fn(),
      getMessages: jest.fn(),
      getMessage: jest.fn(),
      getAvailableProviders: jest.fn(),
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
      expect(result.messageId).toBeDefined();
    });

    it('should handle provider not found error', async () => {
      const publishDto: PublishMessageDto = {
        providerName: 'non-existent-provider',
        message: 'test message',
      };

      jest.spyOn(queueService, 'publishMessage').mockRejectedValue(
        new NotFoundException('Provider non-existent-provider not found'),
      );

      await expect(controller.publishMessage(publishDto)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('subscribe', () => {
    it('should subscribe to a provider successfully', async () => {
      const subscribeDto: SubscribeDto = {
        providerName: 'test-provider',
      };

      jest.spyOn(queueService, 'subscribeToProvider').mockResolvedValue(undefined);

      const result = await controller.subscribe(subscribeDto);

      expect(queueService.subscribeToProvider).toHaveBeenCalledWith('test-provider');
      expect(result.success).toBe(true);
    });

    it('should handle provider not found error during subscription', async () => {
      const subscribeDto: SubscribeDto = {
        providerName: 'non-existent-provider',
      };

      jest.spyOn(queueService, 'subscribeToProvider').mockRejectedValue(
        new NotFoundException('Provider non-existent-provider not found'),
      );

      await expect(controller.subscribe(subscribeDto)).rejects.toThrow(
        NotFoundException,
      );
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
        {
          id: 'msg2',
          body: 'message 2',
          timestamp: new Date(),
          metadata: {},
        },
      ];

      jest.spyOn(queueService, 'getMessages').mockResolvedValue(mockMessages);

      const result = await controller.getMessages('test-provider');

      expect(queueService.getMessages).toHaveBeenCalledWith('test-provider');
      expect(result).toEqual(mockMessages);
    });

    it('should return empty array when no messages', async () => {
      jest.spyOn(queueService, 'getMessages').mockResolvedValue([]);

      const result = await controller.getMessages('test-provider');

      expect(result).toEqual([]);
    });
  });

  describe('getMessage', () => {
    it('should retrieve a single message for a provider', async () => {
      const mockMessage = {
        id: 'msg1',
        body: 'single message',
        timestamp: new Date(),
        metadata: {},
      };

      jest.spyOn(queueService, 'getMessage').mockResolvedValue(mockMessage);

      const result = await controller.getMessage('test-provider');

      expect(queueService.getMessage).toHaveBeenCalledWith('test-provider');
      expect(result).toEqual(mockMessage);
    });

    it('should return null when no message available', async () => {
      jest.spyOn(queueService, 'getMessage').mockResolvedValue(null);

      const result = await controller.getMessage('test-provider');

      expect(result).toBeNull();
    });
  });

  describe('unsubscribe', () => {
    it('should unsubscribe from a provider successfully', async () => {
      jest.spyOn(queueService, 'unsubscribeFromProvider').mockResolvedValue(undefined);

      const result = await controller.unsubscribe('test-provider');

      expect(queueService.unsubscribeFromProvider).toHaveBeenCalledWith('test-provider');
      expect(result.success).toBe(true);
    });
  });

  describe('getProviders', () => {
    it('should return available providers', async () => {
      const mockProviders = ['provider1', 'provider2', 'provider3'];
      jest.spyOn(queueService, 'getAvailableProviders').mockReturnValue(mockProviders);

      const result = await controller.getProviders();

      expect(queueService.getAvailableProviders).toHaveBeenCalled();
      expect(result).toEqual(mockProviders);
    });
  });

  describe('healthCheck', () => {
    it('should return health status of all providers', async () => {
      const mockHealthStatus = {
        'provider1': true,
        'provider2': false,
        'provider3': true,
      };
      jest.spyOn(queueService, 'healthCheck').mockResolvedValue(mockHealthStatus);

      const result = await controller.healthCheck();

      expect(queueService.healthCheck).toHaveBeenCalled();
      expect(result).toEqual(mockHealthStatus);
    });
  });
});
