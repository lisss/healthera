import { Test, TestingModule } from '@nestjs/testing';
import { QueueService } from '../src/messaging/queue-service';
import { QueueLoader } from '../src/messaging/queue-loader';
import { NotFoundException } from '@nestjs/common';

describe('QueueService', () => {
  let service: QueueService;
  let queueLoader: QueueLoader;

  beforeEach(async () => {
    const mockQueueLoader = {
      getProvider: jest.fn(),
      getAllProviders: jest.fn(),
      healthCheck: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QueueService,
        { provide: QueueLoader, useValue: mockQueueLoader },
      ],
    }).compile();

    service = module.get<QueueService>(QueueService);
    queueLoader = module.get<QueueLoader>(QueueLoader);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('publishMessage', () => {
    it('should publish a message to a provider successfully', async () => {
      const mockProvider = {
        connector: {
          publishToInput: jest.fn().mockResolvedValue(undefined),
        },
      };

      jest.spyOn(queueLoader, 'getProvider').mockReturnValue(mockProvider as any);

      const message = {
        id: 'test-message',
        body: 'test body',
        timestamp: new Date(),
      };

      await service.publishMessage('test-provider', message);

      expect(queueLoader.getProvider).toHaveBeenCalledWith('test-provider');
      expect(mockProvider.connector.publishToInput).toHaveBeenCalledWith(message);
    });

    it('should throw NotFoundException when provider does not exist', async () => {
      jest.spyOn(queueLoader, 'getProvider').mockReturnValue(undefined);

      const message = {
        id: 'test-message',
        body: 'test body',
        timestamp: new Date(),
      };

      await expect(service.publishMessage('non-existent', message)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getMessages', () => {
    it('should return and clear cached messages', async () => {
      const mockMessages = [
        { id: 'msg1', body: 'message 1', timestamp: new Date() },
        { id: 'msg2', body: 'message 2', timestamp: new Date() },
      ];

      // Manually add messages to cache
      (service as any).messageCache.set('test-provider', mockMessages);

      const result = await service.getMessages('test-provider');

      expect(result).toEqual(mockMessages);
      expect((service as any).messageCache.get('test-provider')).toEqual([]);
    });
  });

});