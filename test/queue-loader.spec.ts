import { Test, TestingModule } from '@nestjs/testing';
import { QueueLoader } from '../src/messaging/queue-loader';

describe('QueueLoader', () => {
  let service: QueueLoader;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [QueueLoader],
    }).compile();

    service = module.get<QueueLoader>(QueueLoader);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should return empty array when no providers loaded', () => {
    const result = service.getAllProviders();
    expect(result).toEqual([]);
  });

  it('should return undefined when provider does not exist', () => {
    const result = service.getProvider('non-existent');
    expect(result).toBeUndefined();
  });
});