import { Test, TestingModule } from '@nestjs/testing';
import { QueueModule } from './queue.module';
import { QueueLoader } from './queue-loader';
import { QueueService } from './queue-service';

describe('QueueModule', () => {
  let module: TestingModule;
  let mockQueueLoader: any;

  beforeEach(async () => {
    mockQueueLoader = {
      loadProviders: jest.fn().mockResolvedValue(undefined),
      shutdown: jest.fn().mockResolvedValue(undefined),
      getProvider: jest.fn(),
      getAllProviders: jest.fn(),
      healthCheck: jest.fn(),
    };

    module = await Test.createTestingModule({
      imports: [QueueModule],
      providers: [
        { provide: QueueLoader, useValue: mockQueueLoader },
      ],
    }).compile();
  });

  afterEach(async () => {
    await module.close();
  });

  it('should be defined', () => {
    expect(module).toBeDefined();
  });

  it('should be able to create QueueModule instance', () => {
    const queueModule = module.get<QueueModule>(QueueModule);
    expect(queueModule).toBeDefined();
  });

  it('should provide QueueService', () => {
    const queueService = module.get<QueueService>(QueueService);
    expect(queueService).toBeDefined();
  });

  it('should provide QueueLoader', () => {
    const queueLoader = module.get<QueueLoader>(QueueLoader);
    expect(queueLoader).toBeDefined();
  });

  it('should export QueueService and QueueLoader', () => {
    // Test that the module exports are available
    const queueService = module.get<QueueService>(QueueService);
    const queueLoader = module.get<QueueLoader>(QueueLoader);
    
    expect(queueService).toBeDefined();
    expect(queueLoader).toBeDefined();
  });
});
