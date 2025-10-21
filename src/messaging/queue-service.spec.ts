import { Test, TestingModule } from '@nestjs/testing';
import { QueueService } from './queue-service';
import { QueueLoader, QueueProvider } from './queue-loader';
import { QueueMessage } from './queue-interface';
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
      const mockProvider: QueueProvider = {
        name: 'test-provider',
        connector: {
          publishToInput: jest.fn().mockResolvedValue(undefined),
          subscribeToOutput: jest.fn(),
          unsubscribeFromOutput: jest.fn(),
          connect: jest.fn(),
          disconnect: jest.fn(),
          healthCheck: jest.fn(),
        },
        config: {} as any,
      };

      const message: QueueMessage = {
        id: 'msg1',
        body: 'test message',
        timestamp: new Date(),
        metadata: {},
      };

      jest.spyOn(queueLoader, 'getProvider').mockReturnValue(mockProvider);

      await service.publishMessage('test-provider', message);

      expect(queueLoader.getProvider).toHaveBeenCalledWith('test-provider');
      expect(mockProvider.connector.publishToInput).toHaveBeenCalledWith(message);
    });

    it('should throw NotFoundException when provider does not exist', async () => {
      const message: QueueMessage = {
        id: 'msg1',
        body: 'test message',
        timestamp: new Date(),
        metadata: {},
      };

      jest.spyOn(queueLoader, 'getProvider').mockReturnValue(undefined);

      await expect(service.publishMessage('non-existent-provider', message))
        .rejects.toThrow(NotFoundException);
    });
  });

  describe('subscribeToProvider', () => {
    it('should subscribe to a provider successfully', async () => {
      const mockConnector = {
        publishToInput: jest.fn(),
        subscribeToOutput: jest.fn(),
        unsubscribeFromOutput: jest.fn(),
        connect: jest.fn(),
        disconnect: jest.fn(),
        healthCheck: jest.fn(),
      };

      const mockProvider: QueueProvider = {
        name: 'test-provider',
        connector: mockConnector,
        config: {} as any,
      };

      jest.spyOn(queueLoader, 'getProvider').mockReturnValue(mockProvider);

      await service.subscribeToProvider('test-provider');

      expect(queueLoader.getProvider).toHaveBeenCalledWith('test-provider');
      expect(mockConnector.subscribeToOutput).toHaveBeenCalledWith(expect.any(Function));
    });

    it('should cache messages when received', async () => {
      const mockConnector = {
        publishToInput: jest.fn(),
        subscribeToOutput: jest.fn(),
        unsubscribeFromOutput: jest.fn(),
        connect: jest.fn(),
        disconnect: jest.fn(),
        healthCheck: jest.fn(),
      };

      const mockProvider: QueueProvider = {
        name: 'test-provider',
        connector: mockConnector,
        config: {} as any,
      };

      jest.spyOn(queueLoader, 'getProvider').mockReturnValue(mockProvider);

      await service.subscribeToProvider('test-provider');

      // Get the callback function that was passed to subscribeToOutput
      const subscribeCallback = mockConnector.subscribeToOutput.mock.calls[0][0];

      // Simulate receiving a message
      const receivedMessage: QueueMessage = {
        id: 'received-msg',
        body: 'received message',
        timestamp: new Date(),
        metadata: {},
      };

      await subscribeCallback(receivedMessage);

      // Check that the message was cached
      const messages = await service.getMessages('test-provider');
      expect(messages).toHaveLength(1);
      expect(messages[0]).toEqual(receivedMessage);
    });

    it('should throw NotFoundException when provider does not exist', async () => {
      jest.spyOn(queueLoader, 'getProvider').mockReturnValue(undefined);

      await expect(service.subscribeToProvider('non-existent-provider'))
        .rejects.toThrow(NotFoundException);
    });
  });

  describe('getMessages', () => {
    it('should return and clear cached messages', async () => {
      // First subscribe to cache some messages
      const mockConnector = {
        publishToInput: jest.fn(),
        subscribeToOutput: jest.fn(),
        unsubscribeFromOutput: jest.fn(),
        connect: jest.fn(),
        disconnect: jest.fn(),
        healthCheck: jest.fn(),
      };

      const mockProvider: QueueProvider = {
        name: 'test-provider',
        connector: mockConnector,
        config: {} as any,
      };

      jest.spyOn(queueLoader, 'getProvider').mockReturnValue(mockProvider);
      await service.subscribeToProvider('test-provider');

      // Add some messages to cache
      const subscribeCallback = mockConnector.subscribeToOutput.mock.calls[0][0];
      const message1: QueueMessage = {
        id: 'msg1',
        body: 'message 1',
        timestamp: new Date(),
        metadata: {},
      };
      const message2: QueueMessage = {
        id: 'msg2',
        body: 'message 2',
        timestamp: new Date(),
        metadata: {},
      };

      await subscribeCallback(message1);
      await subscribeCallback(message2);

      // Get messages (should clear cache)
      const messages = await service.getMessages('test-provider');
      expect(messages).toHaveLength(2);
      expect(messages[0]).toEqual(message1);
      expect(messages[1]).toEqual(message2);

      // Get messages again (should be empty now)
      const emptyMessages = await service.getMessages('test-provider');
      expect(emptyMessages).toHaveLength(0);
    });

    it('should return empty array when no messages cached', async () => {
      const messages = await service.getMessages('test-provider');
      expect(messages).toEqual([]);
    });
  });

  describe('getMessage', () => {
    it('should return and remove first message from cache', async () => {
      // Set up provider and cache some messages
      const mockConnector = {
        publishToInput: jest.fn(),
        subscribeToOutput: jest.fn(),
        unsubscribeFromOutput: jest.fn(),
        connect: jest.fn(),
        disconnect: jest.fn(),
        healthCheck: jest.fn(),
      };

      const mockProvider: QueueProvider = {
        name: 'test-provider',
        connector: mockConnector,
        config: {} as any,
      };

      jest.spyOn(queueLoader, 'getProvider').mockReturnValue(mockProvider);
      await service.subscribeToProvider('test-provider');

      const subscribeCallback = mockConnector.subscribeToOutput.mock.calls[0][0];
      const message1: QueueMessage = {
        id: 'msg1',
        body: 'first message',
        timestamp: new Date(),
        metadata: {},
      };
      const message2: QueueMessage = {
        id: 'msg2',
        body: 'second message',
        timestamp: new Date(),
        metadata: {},
      };

      await subscribeCallback(message1);
      await subscribeCallback(message2);

      // Get first message
      const firstMessage = await service.getMessage('test-provider');
      expect(firstMessage).toEqual(message1);

      // Get second message
      const secondMessage = await service.getMessage('test-provider');
      expect(secondMessage).toEqual(message2);

      // No more messages
      const noMessage = await service.getMessage('test-provider');
      expect(noMessage).toBeNull();
    });

    it('should return null when no messages available', async () => {
      const message = await service.getMessage('test-provider');
      expect(message).toBeNull();
    });
  });

  describe('unsubscribeFromProvider', () => {
    it('should unsubscribe from a provider successfully', async () => {
      const mockConnector = {
        publishToInput: jest.fn(),
        subscribeToOutput: jest.fn(),
        unsubscribeFromOutput: jest.fn().mockResolvedValue(undefined),
        connect: jest.fn(),
        disconnect: jest.fn(),
        healthCheck: jest.fn(),
      };

      const mockProvider: QueueProvider = {
        name: 'test-provider',
        connector: mockConnector,
        config: {} as any,
      };

      jest.spyOn(queueLoader, 'getProvider').mockReturnValue(mockProvider);

      await service.unsubscribeFromProvider('test-provider');

      expect(queueLoader.getProvider).toHaveBeenCalledWith('test-provider');
      expect(mockConnector.unsubscribeFromOutput).toHaveBeenCalled();
    });

    it('should throw NotFoundException when provider does not exist', async () => {
      jest.spyOn(queueLoader, 'getProvider').mockReturnValue(undefined);

      await expect(service.unsubscribeFromProvider('non-existent-provider'))
        .rejects.toThrow(NotFoundException);
    });
  });

  describe('getAvailableProviders', () => {
    it('should return list of provider names', () => {
      const mockProviders: QueueProvider[] = [
        { name: 'provider1', connector: {} as any, config: {} as any },
        { name: 'provider2', connector: {} as any, config: {} as any },
      ];

      jest.spyOn(queueLoader, 'getAllProviders').mockReturnValue(mockProviders);

      const providers = service.getAvailableProviders();

      expect(queueLoader.getAllProviders).toHaveBeenCalled();
      expect(providers).toEqual(['provider1', 'provider2']);
    });
  });

  describe('healthCheck', () => {
    it('should return health status from queue loader', async () => {
      const mockHealthStatus = {
        'provider1': true,
        'provider2': false,
      };

      jest.spyOn(queueLoader, 'healthCheck').mockResolvedValue(mockHealthStatus);

      const healthStatus = await service.healthCheck();

      expect(queueLoader.healthCheck).toHaveBeenCalled();
      expect(healthStatus).toEqual(mockHealthStatus);
    });
  });
});
