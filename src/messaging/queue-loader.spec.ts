import { Test, TestingModule } from '@nestjs/testing';
import { QueueLoader } from './queue-loader';

describe('QueueLoader', () => {
  let loader: QueueLoader;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [QueueLoader],
    }).compile();

    loader = module.get<QueueLoader>(QueueLoader);
  });

  it('should be defined', () => {
    expect(loader).toBeDefined();
  });

  describe('basic functionality', () => {
    it('should return empty array when no providers loaded', () => {
      const providers = loader.getAllProviders();
      expect(providers).toEqual([]);
    });

    it('should return undefined when provider does not exist', () => {
      const provider = loader.getProvider('non-existent');
      expect(provider).toBeUndefined();
    });

    it('should return empty health status when no providers', async () => {
      const healthStatus = await loader.healthCheck();
      expect(healthStatus).toEqual({});
    });

    it('should handle shutdown gracefully when no providers', async () => {
      await expect(loader.shutdown()).resolves.not.toThrow();
    });

    it('should handle loadProviders gracefully with no environment variables', async () => {
      await expect(loader.loadProviders()).resolves.not.toThrow();
    });
  });
});
