import { Test, TestingModule } from '@nestjs/testing';
import { QueueModule } from './queue.module';

describe('QueueModule', () => {
  let module: TestingModule;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [QueueModule],
    }).compile();
  });

  it('should be defined', () => {
    expect(module).toBeDefined();
  });
});